# API local do projeto consumirapi

Esta API roda em `http://localhost:3001` e foi criada para o projeto React `consumirapi`.

## Como iniciar

```powershell
cd C:\Users\artur\Downloads\react\api
npm start
```

Depois, em outro terminal, rode o React:

```powershell
cd C:\Users\artur\Downloads\react\consumirapi
npm start
```

O site abre em `http://localhost:3000` e consome a API em `http://localhost:3001`.

## Rotas disponíveis

- `GET /alunos`
- `GET /alunos/:id`
- `POST /alunos`
- `PUT /alunos/:id`
- `DELETE /alunos/:id`
- `POST /users`
- `PUT /users`
- `POST /tokens`
- `POST /fotos`

Os dados ficam no arquivo `data.json`, criado automaticamente.
