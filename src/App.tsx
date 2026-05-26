import { useState } from 'react';
import { AgentButton } from './components/AgentButton';
import { ChatUI } from './components/ChatUI';

function App() {
  const [isChatOpen, setIsChatOpen] = useState(false);

  return (
    <div className="app-container">
      <div className="grid-overlay"></div>
      
      <main className="hero">
        <h1>Gemma AirGap Agent</h1>
        <p>
          Switch between fast Cloud AI (Gemma 4 via Google) and a completely
          air-gapped Local model running on your device — no data leaves your browser.
        </p>
        <div style={{ marginTop: '2rem', color: 'var(--text-muted)' }}>
          Click the glowing button to open the terminal.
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
