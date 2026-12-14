import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles/base.css';
import './styles/public.css';
import './styles/admin.css';
createRoot(document.getElementById('root')).render(<App />);
