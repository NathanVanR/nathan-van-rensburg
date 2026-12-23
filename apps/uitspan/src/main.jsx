import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles.css';
import { watchForUpdates } from './updates.js';

watchForUpdates();

createRoot(document.getElementById('root')).render(<App />);
