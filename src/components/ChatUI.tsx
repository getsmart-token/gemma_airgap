import { useState, useEffect, useRef, useCallback } from 'react';
import { MODULES, getModulesList } from '../data/modules';
import {
  startCloudSession,
  sendCloudMessage,
  startGemmaCloudSession,
  sendGemmaCloudMessage,
} from '../services/CloudAgent';
import {
  generateLocalResponse,
  initLocalAgent,
  startLocalSession,
  isLocalModelCached,
  isLocalModelReady,
  downloadLocalModel,
  type ProgressCallback,
} from '../services/LocalAgent';
import { Send, WifiOff, Wifi, Loader, Download, PowerOff } from 'lucide-react';

interface ChatMessage {
  id: string;
  sender: 'user' | 'ai';
  text: string;
}

type LocalStatus =
  | 'idle'
  | 'checking'
  | 'needs-download'
  | 'downloading'
  | 'initializing'
  | 'ready'
  | 'error';

export const ChatUI: React.FC<{ onClose: () => void }> = () => {
  const [activeTab, setActiveTab] = useState<'module' | 'gemma'>('module');
  const [activeModuleId, setActiveModuleId] = useState<number>(1);
  const [inputVal, setInputVal] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [gemmaMessages, setGemmaMessages] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  // Local-model state machine (only used for Module 5 today).
  const [localStatus, setLocalStatus] = useState<LocalStatus>('idle');
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [localError, setLocalError] = useState<string | null>(null);

  // Navigator.onLine state — drives the air-gap gate for Module 5.
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  // Have we ever gone offline this session? Used to detect the
  // "came back online with proof in hand" milestone.
  const [hasBeenOffline, setHasBeenOffline] = useState(false);

  const activeModule = MODULES[activeModuleId];
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Track online/offline globally.
  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => {
      setIsOnline(false);
      setHasBeenOffline(true);
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const onDownloadProgress: ProgressCallback = useCallback(({ ratio }) => {
    setDownloadProgress(Math.round(ratio * 100));
  }, []);

  const startDownload = useCallback(async () => {
    setLocalError(null);
    setLocalStatus('downloading');
    setDownloadProgress(0);
    try {
      await downloadLocalModel(onDownloadProgress);
      setLocalStatus('initializing');
      await initLocalAgent(onDownloadProgress);
      setLocalStatus('ready');
    } catch (err: any) {
      console.error(err);
      setLocalError(err?.message || 'Failed to load local model.');
      setLocalStatus('error');
    }
  }, [onDownloadProgress]);

  // Start a fresh session whenever the active module changes.
  useEffect(() => {
    const greeting: ChatMessage = {
      id: `greeting-${activeModule.id}-${Date.now()}`,
      sender: 'ai',
      text: activeModule.persona.greeting,
    };
    setMessages([greeting]);
    setHasBeenOffline(false);

    if (activeModule.requiresOffline) {
      // Always reset the transcript + hash for the new session.
      startLocalSession(activeModule.id);

      if (isLocalModelReady()) {
        setLocalStatus('ready');
        return;
      }

      setLocalStatus('checking');
      (async () => {
        try {
          const cached = await isLocalModelCached();
          if (!cached) {
            setLocalStatus('needs-download');
            return;
          }
          setLocalStatus('initializing');
          await initLocalAgent(onDownloadProgress);
          setLocalStatus('ready');
        } catch (err: any) {
          console.error(err);
          setLocalError(err?.message || 'Failed to check local model cache.');
          setLocalStatus('error');
        }
      })();
    } else {
      setLocalStatus('idle');
      startCloudSession(activeModule.id);
    }
  }, [activeModule, onDownloadProgress]);

  // Gemma tab init — just start a fresh cloud session with guardrails only.
  useEffect(() => {
    if (activeTab !== 'gemma') return;
    startGemmaCloudSession();
  }, [activeTab]);

  const skipOfflineGate = import.meta.env.VITE_SKIP_OFFLINE_GATE === 'true';

  // Module 5 input gate: must be offline (unless dev flag set) AND model ready.
  const offlineGateBlocked =
    activeTab === 'module' &&
    activeModule.requiresOffline &&
    (!skipOfflineGate && isOnline || localStatus !== 'ready');

  const handleSend = async () => {
    if (!inputVal.trim() || isLoading || offlineGateBlocked) return;

    const userMessage: ChatMessage = {
      id: Date.now().toString(),
      sender: 'user',
      text: inputVal,
    };

    const setCurrentMessages =
      activeTab === 'gemma' ? setGemmaMessages : setMessages;

    setCurrentMessages((prev) => [...prev, userMessage]);
    setInputVal('');
    setIsLoading(true);

    let responseText = '';

    if (activeTab === 'gemma') {
      responseText = await sendGemmaCloudMessage(userMessage.text);
    } else if (activeModule.requiresOffline) {
      try {
        responseText = await generateLocalResponse(userMessage.text);
      } catch (err: any) {
        responseText = 'Error executing local WebGPU model. ' + err.message;
      }
    } else {
      responseText = await sendCloudMessage(userMessage.text);
    }

    const aiMessage: ChatMessage = {
      id: (Date.now() + 1).toString(),
      sender: 'ai',
      text: responseText,
    };
    setCurrentMessages((prev) => [...prev, aiMessage]);
    setIsLoading(false);
  };

  // Pick the right header badge.
  const renderStatusBadge = () => {
    if (!activeModule.requiresOffline) {
      return (
        <div className="status-badge status-cloud">
          <Wifi size={12} /> Live Link
        </div>
      );
    }

    if (localStatus === 'downloading' || localStatus === 'initializing') {
      return (
        <div className="status-badge status-offline">
          <Loader size={12} className="animate-spin" />
          {localStatus === 'downloading'
            ? `Caching ${downloadProgress}%`
            : 'Booting…'}
        </div>
      );
    }

    if (isOnline) {
      return (
        <div className="status-badge status-cloud">
          <Wifi size={12} /> Online — kill switch required
        </div>
      );
    }

    return (
      <div className="status-badge status-offline">
        <WifiOff size={12} /> Air-Gapped
      </div>
    );
  };

  // Pick the right blocker overlay shown above the chat input.
  const renderLocalGate = () => {
    if (!activeModule.requiresOffline) return null;

    if (localStatus === 'checking') {
      return (
        <div className="message ai">
          <Loader size={14} className="animate-spin" /> Scanning device for the
          Void Walker model…
        </div>
      );
    }

    if (localStatus === 'needs-download') {
      return (
        <div className="message ai">
          <strong>Gear up first.</strong>
          <br />
          The Void Walker model needs to be cached to your device before you can
          go offline. ~1.4 GB. One-time download.
          <br />
          <button
            className="send-btn"
            style={{ marginTop: 8, padding: '6px 14px' }}
            onClick={startDownload}
          >
            <Download size={14} /> Cache Model
          </button>
        </div>
      );
    }

    if (localStatus === 'downloading') {
      return (
        <div className="message ai">
          <Loader size={14} className="animate-spin" /> Caching the Void Walker
          model… <strong>{downloadProgress}%</strong>
          <br />
          Keep this tab open. You can take a snack break.
        </div>
      );
    }

    if (localStatus === 'initializing') {
      return (
        <div className="message ai">
          <Loader size={14} className="animate-spin" /> Booting the local
          WebGPU runtime…
        </div>
      );
    }

    if (localStatus === 'error') {
      return (
        <div className="message ai">
          <strong>Signal failed.</strong>
          <br />
          {localError || 'Unknown error loading the local model.'}
          <br />
          <button
            className="send-btn"
            style={{ marginTop: 8, padding: '6px 14px' }}
            onClick={startDownload}
          >
            Try again
          </button>
        </div>
      );
    }

    if (!skipOfflineGate && localStatus === 'ready' && isOnline) {
      return (
        <div className="message ai">
          <PowerOff size={14} /> <strong>Hit the kill switch.</strong>
          <br />
          Turn off Wi-Fi AND Cellular Data (Airplane Mode works). The chat
          unlocks the moment you go dark.
        </div>
      );
    }

    if (localStatus === 'ready' && !isOnline && hasBeenOffline) {
      // optional nudge once they're truly in the Void
      return null;
    }

    return null;
  };

  const currentMessages = activeTab === 'gemma' ? gemmaMessages : messages;
  const inputBlocked = isLoading || offlineGateBlocked;

  const inputPlaceholder = (() => {
    if (activeTab === 'gemma') return 'Chat with Gemma…';
    if (offlineGateBlocked) {
      return activeModule.requiresOffline && isOnline
        ? 'Go offline to unlock the Void…'
        : 'Preparing the local model…';
    }
    return 'Enter prompt...';
  })();

  return (
    <div className="chat-container glass-panel">
      <div className="chat-header">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div className="chat-title">RESISTANCE TERMINAL</div>
          {renderStatusBadge()}
        </div>

        {/* Tab toggle */}
        <div className="tab-toggle">
          <button
            className={activeTab === 'module' ? 'active' : ''}
            onClick={() => setActiveTab('module')}
          >
            MODULES
          </button>
          <button
            className={activeTab === 'gemma' ? 'active' : ''}
            onClick={() => setActiveTab('gemma')}
          >
            GEMMA
          </button>
        </div>

        {activeTab === 'module' && (
          <>
            <select
              className="module-select"
              value={activeModuleId}
              onChange={(e) => setActiveModuleId(Number(e.target.value))}
            >
              {getModulesList().map((m) => (
                <option key={m.id} value={m.id}>
                  Module {m.id}: {m.title}
                </option>
              ))}
            </select>
            <div className="module-info">
              <span>{activeModule.description}</span>
              <span className="reward">+{activeModule.reward} $GETS</span>
            </div>
          </>
        )}

        {activeTab === 'gemma' && (
          <div className="module-info">
            <span>Raw Gemma — guardrails only, no module context</span>
          </div>
        )}
      </div>

      <div className="chat-messages">
        {currentMessages.map((m) => (
          <div key={m.id} className={`message ${m.sender}`}>
            {m.sender === 'ai'
              ? m.text.split('\n').map((line, i) => (
                  <span key={i}>
                    {line}
                    <br />
                  </span>
                ))
              : m.text}
          </div>
        ))}
        {isLoading && <div className="message ai loading-dots">Processing</div>}
        {activeTab === 'module' && renderLocalGate()}
        <div ref={messagesEndRef} />
      </div>

      <div className="chat-input">
        <input
          type="text"
          className="input-field"
          placeholder={inputPlaceholder}
          value={inputVal}
          onChange={(e) => setInputVal(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSend()}
          disabled={inputBlocked}
        />
        <button
          className="send-btn"
          onClick={handleSend}
          disabled={!inputVal.trim() || inputBlocked}
        >
          <Send size={18} />
        </button>
      </div>
    </div>
  );
};
