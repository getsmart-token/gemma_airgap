import { useState } from 'react';
import { AgentButton } from './components/AgentButton';
import { ChatUI } from './components/ChatUI';

function App() {
  const [isChatOpen, setIsChatOpen] = useState(false);

  return (
    <div className="app-container">
      <div className="grid-overlay"></div>
      
      <main className="hero">
        <h1>Agent Button</h1>
        <p>
          Welcome to the Resistance. Switch between fast Cloud-based AI and 
          completely air-gapped Local AI for secure computing operations.
        </p>
        <div style={{ marginTop: '2rem', color: 'var(--text-muted)' }}>
          Click the glowing button to connect to the terminal.
        </div>
      </main>

      {isChatOpen && <ChatUI onClose={() => setIsChatOpen(false)} />}
      
      <AgentButton 
        isOpen={isChatOpen} 
        onClick={() => setIsChatOpen(!isChatOpen)} 
      />
    </div>
  );
}

export default App;
