# ReforçaEdu – MVP

MVP acadêmico do **ReforçaEdu – Sistema de Gerenciamento de Reforço Escolar**, desenvolvido para demonstrar cadastro, consulta e manipulação básica de alunos, aulas e pagamentos.

## 1. Objetivo

Centralizar informações que podem ficar dispersas em agendas e planilhas, ajudando o professor a organizar estudantes, horários e recebimentos.

## 2. Tecnologias

| Tecnologia | Finalidade |
|---|---|
| HTML5 | Estrutura das telas |
| CSS3 | Identidade visual e responsividade |
| JavaScript | Interações e comunicação com a API |
| Node.js + Express | Servidor e regras de negócio |
| SQLite | Persistência local dos dados |
| bcryptjs | Hash das senhas |
| express-session | Sessão de autenticação |
| Git | Controle de versão |
| GitHub | Hospedagem do repositório |

## 3. Funcionalidades implementadas

- Cadastro e login do professor.
- Cadastro, consulta, pesquisa, edição e inativação de alunos.
- Agendamento e listagem de aulas.
- Verificação de conflito entre horários de aulas agendadas do professor.
- Alteração do status da aula para realizada ou cancelada.
- Registro de pagamentos, consulta e confirmação de recebimento.
- Painel com total de alunos ativos, aulas agendadas e valores pendentes.

## 4. Regras de negócio

| Código | Regra |
|---|---|
| RN01 | Nome do aluno é obrigatório. |
| RN02 | E-mail do professor deve ser válido e não pode se repetir. |
| RN03 | Senha do professor deve ter no mínimo 8 caracteres e é armazenada como hash. |
| RN04 | A aula deve estar vinculada a um aluno ativo da conta autenticada. |
| RN05 | Não são permitidas aulas agendadas com sobreposição de horário para o mesmo professor. |
| RN06 | Duração da aula deve ser maior que zero. |
| RN07 | Valor do pagamento deve ser maior que zero. |
| RN08 | Pagamento é criado como PENDENTE e só passa a PAGO após confirmação do professor. |
| RN09 | Um professor só consulta e altera os registros vinculados à sua própria conta. |

## 5. Estrutura do projeto

```text
ReforcaEdu_MVP/
├── public/
│   ├── index.html
│   ├── styles.css
│   └── app.js
├── server.js
├── package.json
├── .gitignore
└── README.md
```

O banco `reforcaedu.sqlite` é criado automaticamente na primeira execução e não deve ser versionado com dados pessoais reais.

## 6. Pré-requisitos

- Node.js 18 ou superior (recomendado).
- npm.
- Navegador atualizado.

## 7. Como executar

1. Extraia a pasta do projeto.
2. Abra um terminal dentro da pasta `ReforcaEdu_MVP`.
3. Instale as dependências:

```bash
npm install
```

4. Inicie o servidor:

```bash
npm start
```

5. Abra no navegador:

```text
http://localhost:3000
```

6. Clique em **Criar conta**, informe nome, e-mail e senha com pelo menos 8 caracteres.
7. Cadastre alunos, agende aulas e registre pagamentos.

O banco SQLite será criado automaticamente no diretório principal.

## 8. Banco de dados

Nome do arquivo: `reforcaedu.sqlite`.

Tabelas: `professor`, `aluno`, `aula`, `pagamento` e `notificacao`.

O esquema é criado pelo servidor na inicialização. A persistência é feita no arquivo SQLite local. Para inspecionar os registros, pode-se utilizar o DB Browser for SQLite.

## 9. API principal

| Método | Rota | Função |
|---|---|---|
| POST | `/api/cadastro` | Criar conta de professor |
| POST | `/api/login` | Autenticar |
| POST | `/api/logout` | Encerrar sessão |
| GET | `/api/resumo` | Consultar indicadores |
| GET/POST | `/api/alunos` | Listar/cadastrar alunos |
| PUT/DELETE | `/api/alunos/:id` | Editar/inativar aluno |
| GET/POST | `/api/aulas` | Listar/agendar aulas |
| PATCH | `/api/aulas/:id/status` | Atualizar situação da aula |
| GET/POST | `/api/pagamentos` | Listar/registrar pagamentos |
| PATCH | `/api/pagamentos/:id/pagar` | Confirmar recebimento |

## 10. Controle de versão – Git e GitHub

Os comandos abaixo devem ser executados pela pessoa estudante no terminal, depois de criar um repositório vazio no GitHub:

```bash
git init
git add .
git commit -m "Estrutura inicial do MVP ReforçaEdu"
git add .
git commit -m "Implementa autenticação e cadastro de professor"
git add .
git commit -m "Implementa cadastro e consulta de alunos"
git add .
git commit -m "Implementa agenda e validação de conflitos"
git add .
git commit -m "Implementa controle de pagamentos e documentação"
git branch -M main
git remote add origin https://github.com/SEU-USUARIO/SEU-REPOSITORIO.git
git push -u origin main
```

Substitua a URL de exemplo pela URL real do repositório criado na sua conta. Os commits devem refletir o trabalho efetivamente realizado; não apresente comandos não executados como evidência.

## 11. Evidências para a entrega

Antes de enviar a atividade, produza suas próprias capturas de tela mostrando:

1. Tela inicial ou painel após o login.
2. Cadastro de um aluno e sua exibição na listagem.
3. Agendamento de aula e mensagem de conflito ao tentar sobrepor horário.
4. Registro de pagamento e atualização para pago.
5. Banco SQLite aberto com registros de teste.
6. Repositório GitHub e histórico real de commits.

## 12. Limitações do MVP

- O banco SQLite é local ao computador em que o servidor está executando.
- O MVP não realiza envio real de notificações por WhatsApp ou e-mail.
- A sessão utiliza armazenamento padrão em memória do Express; para implantação pública, deve ser configurado armazenamento de sessão persistente, HTTPS e segredo por variável de ambiente.
- O sistema é uma demonstração acadêmica e deve receber revisão de segurança e testes adicionais antes de uso com dados reais de crianças ou responsáveis.

## 13. Alinhamento com as atividades anteriores

O MVP mantém o escopo do Documento de Concepção do ReforçaEdu e a modelagem de dados da Atividade Prática 2, com as entidades professor, aluno, aula, pagamento e notificação. Nesta versão, as operações prioritárias implementadas são autenticação, cadastro e consulta de alunos, agendamento de aulas e controle de pagamentos.
