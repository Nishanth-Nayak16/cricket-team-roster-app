import React from 'react';
import ReactDOM from 'react-dom/client';
import { CssBaseline, ThemeProvider, createTheme } from '@mui/material';
import App from './App';
const theme=createTheme({palette:{primary:{main:'#2456a6'},secondary:{main:'#b7791f'},background:{default:'#f4f6fa'}},shape:{borderRadius:12},typography:{fontFamily:'Inter, Roboto, Arial, sans-serif'}});
ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode><ThemeProvider theme={theme}><CssBaseline/><App/></ThemeProvider></React.StrictMode>);
