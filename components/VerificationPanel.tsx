import React from 'react';
import { ExternalLink, CheckCircle } from 'lucide-react';
import { GroundingChunk } from '../types';

interface VerificationPanelProps {
  chunks: GroundingChunk[];
}

const VerificationPanel: React.FC<VerificationPanelProps> = ({ chunks }) => {
  if (!chunks || chunks.length === 0) return null;

  // Filter out chunks that don't have web data
  const sources = chunks.filter(c => c.web?.uri && c.web?.title);

  if (sources.length === 0) return null;

  return (
    <div className="mt-6 bg-slate-900/50 rounded p-4 border border-slate-700 backdrop-blur-sm">
      <div className="flex items-center gap-2 mb-3 text-green-400">
        <CheckCircle size={16} />
        <h3 className="text-xs font-bold uppercase tracking-widest">Verified Sources</h3>
      </div>
      <div className="grid grid-cols-1 gap-2">
        {sources.map((source, idx) => (
            <a
              key={idx}
              href={source.web?.uri}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between p-3 bg-slate-800 hover:bg-slate-700 rounded transition-colors group border-l-2 border-transparent hover:border-blue-400"
            >
              <div className="flex flex-col overflow-hidden">
                <span className="text-sm font-medium text-slate-200 truncate pr-2 group-hover:text-blue-300 transition-colors">
                    {source.web?.title}
                </span>
                <span className="text-xs text-slate-500 truncate">{source.web?.uri}</span>
              </div>
              <ExternalLink size={14} className="text-slate-500 group-hover:text-white flex-shrink-0" />
            </a>
        ))}
      </div>
    </div>
  );
};

export default VerificationPanel;