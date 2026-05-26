const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = 3001;
const DATA_FILE = path.join(__dirname, 'data.json');

const initialData = {
  users: [],
  alunos: [
    {
      id: 1,
      nome: 'Ana',
      sobrenome: 'Silva',
      email: 'ana@email.com',
      idade: 20,
      peso: 60,
      altura: 1.7,
      Fotos: [],
    },
    {
      id: 2,
      nome: 'Carlos',
      sobrenome: 'Souza',
      email: 'carlos@email.com',
      idade: 25,
      peso: 78,
      altura: 1.82,
      Fotos: [],
    },
  ],
  tokens: {},
  nextUserId: 1,
  nextAlunoId: 3,
};

function createDataFileIfNeeded() {
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify(initialData, null, 2));
  }
}

function readData() {
  createDataFileIfNeeded();
  return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
}

function writeData(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

function send(res, statusCode, body = {}) {
  res.writeHead(statusCode, {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Content-Type': 'application/json; charset=utf-8',
  });
  res.end(JSON.stringify(body));
}

function sendNoContent(res) {
  res.writeHead(204, {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  });
  res.end();
}

function readBody(req) {
  return new Promise((resolve) => {
    let body = '';

    req.on('data', (chunk) => {
      body += chunk.toString();
    });

    req.on('end', () => {
      if (!body) {
        resolve({});
        return;
      }

      try {
        resolve(JSON.parse(body));
      } catch {
        resolve({});
      }
    });
  });
}

function getUserFromToken(req, data) {
  const authorization = req.headers.authorization || '';
  const token = authorization.replace('Bearer ', '').trim();
  const userId = data.tokens[token];

  if (!userId) return null;

  return data.users.find((user) => user.id === userId) || null;
}

function publicUser(user) {
  return {
    id: user.id,
    nome: user.nome,
    email: user.email,
  };
}

function validateUser({ nome, email, password }, isUpdate = false) {
  const errors = [];

  if (!nome || nome.length < 3 || nome.length > 255) {
    errors.push('Nome deve ter entre 3 e 255 caracteres.');
  }

  if (!email || !email.includes('@')) {
    errors.push('E-mail invalido.');
  }

  if (!isUpdate && (!password || password.length < 6 || password.length > 50)) {
    errors.push('Senha deve ter entre 6 e 50 caracteres.');
  }

  if (isUpdate && password && (password.length < 6 || password.length > 50)) {
    errors.push('Senha deve ter entre 6 e 50 caracteres.');
  }

  return errors;
}

function validateAluno(aluno) {
  const errors = [];
  const idade = Number(aluno.idade);
  const peso = Number(aluno.peso);
  const altura = Number(aluno.altura);

  if (!aluno.nome || aluno.nome.length < 3 || aluno.nome.length > 255) {
    errors.push('Nome precisa ter entre 3 e 255 caracteres.');
  }

  if (!aluno.sobrenome || aluno.sobrenome.length < 3 || aluno.sobrenome.length > 255) {
    errors.push('Sobrenome precisa ter entre 3 e 255 caracteres.');
  }

  if (!aluno.email || !aluno.email.includes('@')) {
    errors.push('E-mail invalido.');
  }

  if (!Number.isInteger(idade)) {
    errors.push('Idade invalida.');
  }

  if (Number.isNaN(peso)) {
    errors.push('Peso invalido.');
  }

  if (Number.isNaN(altura)) {
    errors.push('Altura invalida.');
  }

  return errors;
}

function requireLogin(req, res, data) {
  const user = getUserFromToken(req, data);

  if (!user) {
    send(res, 401, { errors: ['Voce precisa fazer login.'] });
    return null;
  }

  return user;
}

async function handleUsers(req, res, data) {
  if (req.method === 'POST') {
    const body = await readBody(req);
    const errors = validateUser(body);

    if (errors.length > 0) {
      send(res, 400, { errors });
      return;
    }

    const emailExists = data.users.some((user) => user.email === body.email);

    if (emailExists) {
      send(res, 409, { errors: ['E-mail ja cadastrado.'] });
      return;
    }

    const user = {
      id: data.nextUserId,
      nome: body.nome,
      email: body.email,
      password: body.password,
    };

    data.nextUserId += 1;
    data.users.push(user);
    writeData(data);

    send(res, 201, publicUser(user));
    return;
  }

  if (req.method === 'PUT') {
    const user = requireLogin(req, res, data);
    if (!user) return;

    const body = await readBody(req);
    const updatedUser = {
      ...user,
      nome: body.nome,
      email: body.email,
      password: body.password || user.password,
    };

    const errors = validateUser(updatedUser, true);

    if (errors.length > 0) {
      send(res, 400, { errors });
      return;
    }

    const emailExists = data.users.some((item) => item.id !== user.id && item.email === updatedUser.email);

    if (emailExists) {
      send(res, 409, { errors: ['E-mail ja cadastrado.'] });
      return;
    }

    Object.assign(user, updatedUser);
    writeData(data);
    send(res, 200, publicUser(user));
    return;
  }

  send(res, 404, { errors: ['Rota nao encontrada.'] });
}

async function handleTokens(req, res, data) {
  if (req.method !== 'POST') {
    send(res, 404, { errors: ['Rota nao encontrada.'] });
    return;
  }

  const body = await readBody(req);
  const user = data.users.find((item) => item.email === body.email && item.password === body.password);

  if (!user) {
    send(res, 401, { errors: ['Usuario ou senha invalidos.'] });
    return;
  }

  const token = crypto.randomBytes(32).toString('hex');
  data.tokens[token] = user.id;
  writeData(data);

  send(res, 200, {
    token,
    user: publicUser(user),
  });
}

async function handleAlunos(req, res, data, pathname) {
  const parts = pathname.split('/').filter(Boolean);
  const id = parts[1] ? Number(parts[1]) : null;

  if (req.method === 'GET' && !id) {
    send(res, 200, data.alunos);
    return;
  }

  if (req.method === 'GET' && id) {
    const aluno = data.alunos.find((item) => item.id === id);

    if (!aluno) {
      send(res, 404, { errors: ['Aluno nao encontrado.'] });
      return;
    }

    send(res, 200, aluno);
    return;
  }

  const user = requireLogin(req, res, data);
  if (!user) return;

  if (req.method === 'POST' && !id) {
    const body = await readBody(req);
    const errors = validateAluno(body);

    if (errors.length > 0) {
      send(res, 400, { errors });
      return;
    }

    const aluno = {
      id: data.nextAlunoId,
      nome: body.nome,
      sobrenome: body.sobrenome,
      email: body.email,
      idade: Number(body.idade),
      peso: Number(body.peso),
      altura: Number(body.altura),
      Fotos: [],
    };

    data.nextAlunoId += 1;
    data.alunos.push(aluno);
    writeData(data);

    send(res, 201, aluno);
    return;
  }

  if (req.method === 'PUT' && id) {
    const aluno = data.alunos.find((item) => item.id === id);

    if (!aluno) {
      send(res, 404, { errors: ['Aluno nao encontrado.'] });
      return;
    }

    const body = await readBody(req);
    const updatedAluno = {
      ...aluno,
      nome: body.nome,
      sobrenome: body.sobrenome,
      email: body.email,
      idade: Number(body.idade),
      peso: Number(body.peso),
      altura: Number(body.altura),
    };
    const errors = validateAluno(updatedAluno);

    if (errors.length > 0) {
      send(res, 400, { errors });
      return;
    }

    Object.assign(aluno, updatedAluno);
    writeData(data);
    send(res, 200, aluno);
    return;
  }

  if (req.method === 'DELETE' && id) {
    const alunoIndex = data.alunos.findIndex((item) => item.id === id);

    if (alunoIndex < 0) {
      send(res, 404, { errors: ['Aluno nao encontrado.'] });
      return;
    }

    data.alunos.splice(alunoIndex, 1);
    writeData(data);
    sendNoContent(res);
    return;
  }

  send(res, 404, { errors: ['Rota nao encontrada.'] });
}

async function handleFotos(req, res, data) {
  if (req.method !== 'POST') {
    send(res, 404, { errors: ['Rota nao encontrada.'] });
    return;
  }

  const user = requireLogin(req, res, data);
  if (!user) return;

  let rawBody = '';

  await new Promise((resolve) => {
    req.on('data', (chunk) => {
      rawBody += chunk.toString('binary');
    });
    req.on('end', resolve);
  });

  const alunoIdMatch = rawBody.match(/name="aluno_id"\r\n\r\n(\d+)/);
  const alunoId = alunoIdMatch ? Number(alunoIdMatch[1]) : null;
  const aluno = data.alunos.find((item) => item.id === alunoId);

  if (!aluno) {
    send(res, 404, { errors: ['Aluno nao encontrado.'] });
    return;
  }

  aluno.Fotos = [
    {
      id: Date.now(),
      url: 'https://via.placeholder.com/180x180.png?text=Foto',
    },
  ];

  writeData(data);
  send(res, 201, aluno.Fotos[0]);
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    sendNoContent(res);
    return;
  }

  const data = readData();
  const url = new URL(req.url, `http://localhost:${PORT}`);
  const pathname = url.pathname.replace(/\/$/, '') || '/';

  try {
    if (pathname === '/users') {
      await handleUsers(req, res, data);
      return;
    }

    if (pathname === '/tokens') {
      await handleTokens(req, res, data);
      return;
    }

    if (pathname === '/alunos' || pathname.startsWith('/alunos/')) {
      await handleAlunos(req, res, data, pathname);
      return;
    }

    if (pathname === '/fotos') {
      await handleFotos(req, res, data);
      return;
    }

    send(res, 404, { errors: ['Rota nao encontrada.'] });
  } catch (error) {
    send(res, 500, { errors: ['Erro interno da API.'], detail: error.message });
  }
});

server.listen(PORT, () => {
  console.log(`API rodando em http://localhost:${PORT}`);
});
