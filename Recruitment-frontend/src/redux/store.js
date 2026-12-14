
import { configureStore, combineReducers } from "@reduxjs/toolkit";

import authReducer from "./authSlice";
import candidateReducer from "./candidateSlice";

const store = configureStore({
  reducer: combineReducers({
    auth: authReducer,
    candidate: candidateReducer,
  }),
  devTools: true,
});

export default store;
