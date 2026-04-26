import { useState, useEffect, useRef } from 'react';
import { MODULES, getModulesList } from '../data/modules';
import { generateCloudResponse } from '../services/CloudAgent';
import { generateLocalResponse, initLocalAgent } from '../services/LocalAgent';
import { Send, WifiOff, Wifi, Loader } from 'lucide-react';

interface ChatMessage {
  id: string;
  sender: 'user' | 'ai';
  text: string;
}

export const ChatUI: React.FC<{ onClose: () => void }> = () => {
  const [activeModuleId, setActiveModuleId] = useState<number>(1);
  const [inputVal, setInputVal] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isCachingLocal, setIsCachingLocal] = useState(false);

  const activeModule = MODULES[activeModuleId];
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Scroll to bottom on new message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Pre-load local model if Module 5 selected
  useEffect(() => {
    if (activeModule.requiresOffline) {
      setIsCachingLocal(true);
      initLocalAgent()
        .then(() => setIsCachingLocal(false))
        .catch(() => setIsCachingLocal(false)); // Error handled in generation
    }
  }, [activeModule]);

  const handleSend = async () => {
    if (!inputVal.trim() || isLoading || isCachingLocal) return;

    const userMessage: ChatMessage = { id: Date.now().toString(), sender: 'user', text: inputVal };
    setMessages(prev => [...prev, userMessage]);
    setInputVal('');
    setIsLoading(true);

    const contextContext = `You are a Resistance AI Agent. Your current mission module is '${activeModule.title}'. \nContext: ${activeModule.description}\nHelp the user and stay in character. Keep responses concise.`;

    let responseText = '';
    
    if (activeModule.requiresOffline) {
      // Trigger Local Mode
      try {
        responseText = await generateLocalResponse(userMessage.text, contextContext);
      } catch (err: any) {
        responseText = 'Error executing local WebGPU model. ' + err.message;
      }
    } else {
      // Trigger Cloud Mode
      responseText = await generateCloudResponse(userMessage.text, contextContext);
    }

    const aiMessage: ChatMessage = { id: (Date.now() + 1).toString(), sender: 'ai', text: responseText };
    setMessages(prev => [...prev, aiMessage]);
    setIsLoading(false);
  };

  return (
    <div className="chat-container glass-panel">
      <div className="chat-header">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div className="chat-title">
            RESISTANCE TERMINAL
          </div>
          {activeModule.requiresOffline ? (
            <div className="status-badge status-offline">
               {isCachingLocal ? <Loader size={12} className="animate-spin" /> : <WifiOff size={12} />}
               {isCachingLocal ? 'Caching Model...' : 'Air-Gapped'}
            </div>
          ) : (
            <div className="status-badge status-cloud">
               <Wifi size={12} /> Live Link
            </div>
          )}
        </div>
        
        <select 
          className="module-select" 
          value={activeModuleId} 
          onChange={(e) => {
            setActiveModuleId(Number(e.target.value));
            setMessages([]); // clear chat on module switch
          }}
        >
          {getModulesList().map(m => (
            <option key={m.id} value={m.id}>
              Module {m.id}: {m.title}
            </option>
          ))}
        </select>
        <div className="module-info">
          <span>{activeModule.description}</span>
          <span className="reward">+{activeModule.reward} $GETS</span>
        </div>
      </div>

      <div className="chat-messages">
        {messages.length === 0 && (
          <div className="message ai">
            Awaiting command for Module {activeModuleId}...
          </div>
        )}
        {messages.map(m => (
          <div key={m.id} className={`message ${m.sender}`}>
             {m.sender === 'ai' ? (
                // Simple formatting for AI messages (split newlines or bold)
                m.text.split('\n').map((line, i) => (
                  <span key={i}>{line}<br/></span>
                ))
             ) : m.text}
          </div>
        ))}
        {isLoading && (
          <div className="message ai loading-dots">Processing</div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <div className="chat-input">
        <input 
          type="text" 
          className="input-field" 
          placeholder="Enter prompt..." 
          value={inputVal}
          onChange={e => setInputVal(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && handleSend()}
          disabled={isLoading || isCachingLocal}
        />
        <button 
          className="send-btn" 
          onClick={handleSend} 
          disabled={!inputVal.trim() || isLoading || isCachingLocal}
        >
          <Send size={18} />
        </button>
      </div>
    </div>
  );
};
