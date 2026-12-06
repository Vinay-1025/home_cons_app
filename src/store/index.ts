import { configureStore } from '@reduxjs/toolkit';
import { setOnSessionExpired } from '../services/api';
import authReducer, { sessionExpired } from './authSlice';
import networkReducer from './networkSlice';
import projectDataReducer from './projectSlice';

export const store = configureStore({
  reducer: {
    auth: authReducer,
    network: networkReducer,
    projectData: projectDataReducer,
  },
});

setOnSessionExpired(() => {
  store.dispatch(sessionExpired());
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
