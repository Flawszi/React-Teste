import { call, put, all, takeLatest } from 'redux-saga/effects';
import { toast } from 'react-toastify';
import { get } from 'lodash';
import * as actions from './actions';
import * as types from '../types';
import axios from '../../../services/axios';

function* loginRequest({ payload }) {
  try {
    const response = yield call(axios.post, '/tokens', payload);
    yield put(actions.loginSuccess({ ...response.data }));

    toast.success('Voce fez login');

    axios.defaults.headers.Authorization = `Bearer ${response.data.token}`;

    payload.history.push(payload.prevPath);
  } catch (e) {
    toast.error('Usuario ou senha invalidos.');

    yield put(actions.loginFailure());
  }
}

function persistRehydrate({ payload }) {
  const token = get(payload, 'auth.token', '');
  if (!token) return;
  axios.defaults.headers.Authorization = `Bearer ${token}`;
}

// eslint-disable-next-line consistent-return
function* registerRequest({ payload }) {
  const { id, nome, email, password, history } = payload;

  try {
    if (id) {
      yield call(axios.put, '/users', {
        email,
        nome,
        password: password || undefined,
      });
      toast.success('Conta alterada com sucesso!');
      yield put(actions.registerUpdatedSuccess({ nome, email, password }));
    } else {
      yield call(axios.post, '/users', {
        email,
        nome,
        password,
      });
      toast.success('Conta criada com sucesso!');
      yield put(actions.registerCreatedSuccess({ nome, email, password }));
      history.push('/login');
    }
  } catch (e) {
    const response = get(e, 'response', null);

    if (!response) {
      toast.error('Nao foi possivel conectar com a API. Verifique se ela esta rodando na porta 3001.');
      yield put(actions.registerFailure());
      return;
    }

    const errors = get(response, 'data.errors', []);
    const message = get(response, 'data.message', '');
    const status = get(response, 'status', 0);

    if (status === 401) {
      toast.error('Voce precisa fazer login novamente.');
      yield put(actions.loginFailure());
      return history.push('/login');
    }

    if (status === 409) {
      toast.error('E-mail ja cadastrado.');
    } else if (Array.isArray(errors) && errors.length > 0) {
      errors.map((error) => toast.error(error));
    } else if (typeof errors === 'string' && errors) {
      toast.error(errors);
    } else if (message) {
      toast.error(message);
    } else {
      toast.error('Erro desconhecido');
    }

    yield put(actions.registerFailure());
  }
}

export default all([
  takeLatest(types.LOGIN_REQUEST, loginRequest),
  takeLatest(types.PERSIST_REHYDRATE, persistRehydrate),
  takeLatest(types.REGISTER_REQUEST, registerRequest),
]);
