const express = require('express');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const db = new sqlite3.Database(path.join(__dirname, 'reforcaedu.sqlite'));

db.serialize(() => {
  db.run('PRAGMA foreign_keys = ON');
  db.run(`CREATE TABLE IF NOT EXISTS professor (
    id_professor INTEGER PRIMARY KEY AUTOINCREMENT,
    nome TEXT NOT NULL, email TEXT NOT NULL UNIQUE,
    telefone TEXT, senha_hash TEXT NOT NULL,
    data_cadastro TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`);
  db.run(`CREATE TABLE IF NOT EXISTS aluno (
    id_aluno INTEGER PRIMARY KEY AUTOINCREMENT,
    id_professor INTEGER NOT NULL,
    nome TEXT NOT NULL, email TEXT, telefone TEXT, serie_escolar TEXT,
    observacoes TEXT, ativo INTEGER NOT NULL DEFAULT 1,
    data_cadastro TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(id_professor) REFERENCES professor(id_professor)
  )`);
  db.run(`CREATE TABLE IF NOT EXISTS aula (
    id_aula INTEGER PRIMARY KEY AUTOINCREMENT,
    id_aluno INTEGER NOT NULL, data_hora_inicio TEXT NOT NULL,
    duracao_minutos INTEGER NOT NULL CHECK(duracao_minutos > 0),
    conteudo TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'AGENDADA'
      CHECK(status IN ('AGENDADA','REALIZADA','CANCELADA')),
    observacoes TEXT,
    FOREIGN KEY(id_aluno) REFERENCES aluno(id_aluno)
  )`);
  db.run(`CREATE TABLE IF NOT EXISTS pagamento (
    id_pagamento INTEGER PRIMARY KEY AUTOINCREMENT,
    id_aluno INTEGER NOT NULL, id_aula INTEGER,
    valor REAL NOT NULL CHECK(valor > 0), data_vencimento TEXT NOT NULL,
    data_pagamento TEXT, forma_pagamento TEXT,
    status TEXT NOT NULL DEFAULT 'PENDENTE'
      CHECK(status IN ('PENDENTE','PAGO','CANCELADO')),
    descricao TEXT,
    FOREIGN KEY(id_aluno) REFERENCES aluno(id_aluno),
    FOREIGN KEY(id_aula) REFERENCES aula(id_aula) ON DELETE SET NULL
  )`);
  db.run(`CREATE TABLE IF NOT EXISTS notificacao (
    id_notificacao INTEGER PRIMARY KEY AUTOINCREMENT,
    id_professor INTEGER NOT NULL, id_aluno INTEGER, id_aula INTEGER,
    id_pagamento INTEGER, tipo TEXT NOT NULL, mensagem TEXT NOT NULL,
    data_envio TEXT, status TEXT NOT NULL DEFAULT 'PENDENTE',
    FOREIGN KEY(id_professor) REFERENCES professor(id_professor),
    FOREIGN KEY(id_aluno) REFERENCES aluno(id_aluno),
    FOREIGN KEY(id_aula) REFERENCES aula(id_aula),
    FOREIGN KEY(id_pagamento) REFERENCES pagamento(id_pagamento)
  )`);
  db.run('CREATE INDEX IF NOT EXISTS idx_aluno_professor ON aluno(id_professor)');
  db.run('CREATE INDEX IF NOT EXISTS idx_aula_data ON aula(data_hora_inicio)');
});

app.use(express.json());
app.use(session({
  secret: process.env.SESSION_SECRET || 'troque-esta-chave-em-producao',
  resave: false, saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'lax', secure: false, maxAge: 8*60*60*1000 }
}));
app.use(express.static(path.join(__dirname, 'public')));

const run = (sql, params=[]) => new Promise((resolve,reject) =>
  db.run(sql, params, function(err){ if(err) reject(err); else resolve({id:this.lastID, changes:this.changes}); }));
const get = (sql, params=[]) => new Promise((resolve,reject) =>
  db.get(sql, params, (err,row)=>err?reject(err):resolve(row)));
const all = (sql, params=[]) => new Promise((resolve,reject) =>
  db.all(sql, params, (err,rows)=>err?reject(err):resolve(rows)));
const auth = (req,res,next) => req.session.professorId ? next() : res.status(401).json({erro:'Faça login para continuar.'});
const clean = v => String(v ?? '').trim();
const validEmail = v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);

app.post('/api/cadastro', async (req,res) => {
  try {
    const nome=clean(req.body.nome), email=clean(req.body.email).toLowerCase();
    const telefone=clean(req.body.telefone), senha=String(req.body.senha || '');
    if(!nome || !email || !senha) return res.status(400).json({erro:'Nome, e-mail e senha são obrigatórios.'});
    if(!validEmail(email)) return res.status(400).json({erro:'Informe um e-mail válido.'});
    if(senha.length < 8) return res.status(400).json({erro:'A senha deve ter pelo menos 8 caracteres.'});
    const hash=await bcrypt.hash(senha,10);
    const result=await run('INSERT INTO professor(nome,email,telefone,senha_hash) VALUES(?,?,?,?)',[nome,email,telefone,hash]);
    req.session.professorId=result.id;
    res.json({ok:true,nome});
  } catch(e) { res.status(400).json({erro:e.message.includes('UNIQUE')?'Este e-mail já está cadastrado.':'Não foi possível criar a conta.'}); }
});
app.post('/api/login', async (req,res) => {
  try {
    const email=clean(req.body.email).toLowerCase(), senha=String(req.body.senha||'');
    const p=await get('SELECT * FROM professor WHERE email=?',[email]);
    if(!p || !(await bcrypt.compare(senha,p.senha_hash))) return res.status(401).json({erro:'E-mail ou senha inválidos.'});
    req.session.professorId=p.id_professor; res.json({ok:true,nome:p.nome});
  } catch(e){res.status(500).json({erro:'Falha ao realizar login.'});}
});
app.post('/api/logout',(req,res)=>req.session.destroy(()=>res.json({ok:true})));
app.get('/api/me',auth,async(req,res)=>{
  const p=await get('SELECT id_professor,nome,email FROM professor WHERE id_professor=?',[req.session.professorId]);
  res.json(p);
});

app.get('/api/resumo',auth,async(req,res)=>{
  const id=req.session.professorId;
  const alunos=await get('SELECT COUNT(*) n FROM aluno WHERE id_professor=? AND ativo=1',[id]);
  const aulas=await get(`SELECT COUNT(*) n FROM aula a JOIN aluno al ON al.id_aluno=a.id_aluno
    WHERE al.id_professor=? AND a.status='AGENDADA'`,[id]);
  const pendentes=await get(`SELECT COALESCE(SUM(pg.valor),0) total FROM pagamento pg
    JOIN aluno al ON al.id_aluno=pg.id_aluno WHERE al.id_professor=? AND pg.status='PENDENTE'`,[id]);
  res.json({alunos:alunos.n,aulas:aulas.n,pendentes:pendentes.total});
});
app.get('/api/alunos',auth,async(req,res)=>{
  const q=`%${clean(req.query.busca)}%`;
  const rows=await all(`SELECT id_aluno,nome,email,telefone,serie_escolar,observacoes,ativo
    FROM aluno WHERE id_professor=? AND nome LIKE ? ORDER BY nome`,[req.session.professorId,q]);
  res.json(rows);
});
app.post('/api/alunos',auth,async(req,res)=>{
  const nome=clean(req.body.nome), email=clean(req.body.email), telefone=clean(req.body.telefone);
  if(!nome) return res.status(400).json({erro:'O nome do aluno é obrigatório.'});
  if(email && !validEmail(email)) return res.status(400).json({erro:'O e-mail informado não é válido.'});
  try{
    const r=await run(`INSERT INTO aluno(id_professor,nome,email,telefone,serie_escolar,observacoes)
      VALUES(?,?,?,?,?,?)`,[req.session.professorId,nome,email,telefone,clean(req.body.serie_escolar),clean(req.body.observacoes)]);
    res.json({ok:true,id:r.id});
  }catch(e){res.status(500).json({erro:'Não foi possível cadastrar o aluno.'});}
});
app.put('/api/alunos/:id',auth,async(req,res)=>{
  const nome=clean(req.body.nome);
  if(!nome) return res.status(400).json({erro:'O nome é obrigatório.'});
  const r=await run(`UPDATE aluno SET nome=?,email=?,telefone=?,serie_escolar=?,observacoes=?
    WHERE id_aluno=? AND id_professor=?`,
    [nome,clean(req.body.email),clean(req.body.telefone),clean(req.body.serie_escolar),clean(req.body.observacoes),req.params.id,req.session.professorId]);
  if(!r.changes) return res.status(404).json({erro:'Aluno não encontrado.'});
  res.json({ok:true});
});
app.delete('/api/alunos/:id',auth,async(req,res)=>{
  const r=await run('UPDATE aluno SET ativo=0 WHERE id_aluno=? AND id_professor=?',[req.params.id,req.session.professorId]);
  if(!r.changes) return res.status(404).json({erro:'Aluno não encontrado.'});
  res.json({ok:true});
});

app.get('/api/aulas',auth,async(req,res)=>{
  const rows=await all(`SELECT a.*,al.nome aluno_nome FROM aula a JOIN aluno al ON al.id_aluno=a.id_aluno
    WHERE al.id_professor=? ORDER BY a.data_hora_inicio DESC`,[req.session.professorId]);
  res.json(rows);
});
app.post('/api/aulas',auth,async(req,res)=>{
  const id=Number(req.body.id_aluno), inicio=clean(req.body.data_hora_inicio), dur=Number(req.body.duracao_minutos), conteudo=clean(req.body.conteudo);
  if(!id || !inicio || !conteudo || !Number.isInteger(dur) || dur<=0) return res.status(400).json({erro:'Preencha aluno, data, duração válida e conteúdo.'});
  const aluno=await get('SELECT id_aluno FROM aluno WHERE id_aluno=? AND id_professor=? AND ativo=1',[id,req.session.professorId]);
  if(!aluno) return res.status(400).json({erro:'Selecione um aluno ativo cadastrado em sua conta.'});
  const start=new Date(inicio);
  if(Number.isNaN(start.getTime())) return res.status(400).json({erro:'Data e horário inválidos.'});
  const end=new Date(start.getTime()+dur*60000);
  const existentes=await all(`SELECT a.data_hora_inicio,a.duracao_minutos FROM aula a
    JOIN aluno al ON al.id_aluno=a.id_aluno
    WHERE al.id_professor=? AND a.status='AGENDADA'`,[req.session.professorId]);
  const conflito=existentes.some(a=>{
    const s=new Date(a.data_hora_inicio), e=new Date(s.getTime()+Number(a.duracao_minutos)*60000);
    return start<e && end>s;
  });
  if(conflito) return res.status(409).json({erro:'Conflito de horário: já existe uma aula nesse intervalo.'});
  const r=await run(`INSERT INTO aula(id_aluno,data_hora_inicio,duracao_minutos,conteudo)
    VALUES(?,?,?,?)`,[id,inicio,dur,conteudo]);
  res.json({ok:true,id:r.id});
});
app.patch('/api/aulas/:id/status',auth,async(req,res)=>{
  const status=clean(req.body.status);
  if(!['AGENDADA','REALIZADA','CANCELADA'].includes(status)) return res.status(400).json({erro:'Status inválido.'});
  const r=await run(`UPDATE aula SET status=? WHERE id_aula=? AND id_aluno IN
    (SELECT id_aluno FROM aluno WHERE id_professor=?)`,[status,req.params.id,req.session.professorId]);
  if(!r.changes) return res.status(404).json({erro:'Aula não encontrada.'});
  res.json({ok:true});
});
app.get('/api/pagamentos',auth,async(req,res)=>{
  const rows=await all(`SELECT pg.*,al.nome aluno_nome FROM pagamento pg JOIN aluno al ON al.id_aluno=pg.id_aluno
    WHERE al.id_professor=? ORDER BY pg.data_vencimento DESC`,[req.session.professorId]);
  res.json(rows);
});
app.post('/api/pagamentos',auth,async(req,res)=>{
  const id=Number(req.body.id_aluno), valor=Number(req.body.valor), venc=clean(req.body.data_vencimento);
  if(!id || !Number.isFinite(valor) || valor<=0 || !venc) return res.status(400).json({erro:'Informe aluno, valor maior que zero e vencimento.'});
  const aluno=await get('SELECT id_aluno FROM aluno WHERE id_aluno=? AND id_professor=? AND ativo=1',[id,req.session.professorId]);
  if(!aluno) return res.status(400).json({erro:'Aluno inválido.'});
  const r=await run(`INSERT INTO pagamento(id_aluno,valor,data_vencimento,forma_pagamento,descricao)
    VALUES(?,?,?,?,?)`,[id,valor,venc,clean(req.body.forma_pagamento),clean(req.body.descricao)]);
  res.json({ok:true,id:r.id});
});
app.patch('/api/pagamentos/:id/pagar',auth,async(req,res)=>{
  const r=await run(`UPDATE pagamento SET status='PAGO',data_pagamento=CURRENT_TIMESTAMP
    WHERE id_pagamento=? AND id_aluno IN (SELECT id_aluno FROM aluno WHERE id_professor=?) AND status='PENDENTE'`,
    [req.params.id,req.session.professorId]);
  if(!r.changes) return res.status(404).json({erro:'Pagamento pendente não encontrado.'});
  res.json({ok:true});
});

app.use((err,req,res,next)=>{ console.error(err); res.status(500).json({erro:'Erro interno do servidor.'}); });
app.listen(PORT,()=>console.log(`ReforçaEdu disponível em http://localhost:${PORT}`));
