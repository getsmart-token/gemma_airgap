import { Cpu } from 'lucide-react';

interface AgentButtonProps {
  onClick: () => void;
  isOpen: boolean;
}

export const AgentButton: React.FC<AgentButtonProps> = ({ onClick, isOpen }) => {
  return (
    <div className={`agent-button ${isOpen ? 'open' : ''}`} onClick={onClick} title="Toggle Resistance Agent">
      <div className="pulse-ring"></div>
      <Cpu size={32} />
    </div>
  );
};
