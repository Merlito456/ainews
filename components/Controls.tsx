import React, { useState } from 'react';
import { Globe, Play, Loader2, Radio, Repeat } from 'lucide-react';
import { AppState } from '../types';

interface ControlsProps {
  onGenerate: (country: string, topic: string, continuous: boolean) => void;
  appState: AppState;
  isContinuous: boolean;
  onToggleContinuous: (value: boolean) => void;
}

const COUNTRIES = ["Philippines", "United States", "United Kingdom", "Canada", "Australia", "India", "Japan", "Germany", "France", "Brazil", "World"];
const TOPICS = ["General", "Technology", "Politics", "Business", "Sports", "Science"];

const Controls: React.FC<ControlsProps> = ({ onGenerate, appState, isContinuous, onToggleContinuous }) => {
  const [selectedCountry, setSelectedCountry] = useState("Philippines");
  const [selectedTopic, setSelectedTopic] = useState("General");

  const isLoading = appState === AppState.FETCHING_NEWS || appState === AppState.GENERATING_MEDIA || appState === AppState.BUFFERING;
  const isPlaying = appState === AppState.PLAYING;

  const handleStart = () => {
    if (!isLoading) { 
        if (isPlaying && isContinuous) {
           return;
        }
        onGenerate(selectedCountry, selectedTopic, isContinuous);
    }
  };

  return (
    <div className="bg-slate-800 border-t-4 border-red-600 rounded-lg shadow-2xl p-6 w-full mx-auto md:mx-0">
      <div className="flex items-center gap-2 mb-6 text-red-500">
        <Radio className="animate-pulse" size={24} />
        <h2 className="text-2xl font-headline font-bold uppercase tracking-wider text-white">Broadcast Control</h2>
      </div>

      <div className="space-y-4">
        <div>
          <label className="block text-slate-400 text-sm font-semibold mb-2 uppercase tracking-wide">
            Select Region
          </label>
          <div className="relative">
            <Globe className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={18} />
            <select
              value={selectedCountry}
              onChange={(e) => setSelectedCountry(e.target.value)}
              className="w-full bg-slate-900 text-white pl-10 pr-4 py-3 rounded border border-slate-700 focus:border-red-500 focus:ring-1 focus:ring-red-500 outline-none appearance-none transition-colors"
              disabled={isLoading || isPlaying}
            >
              {COUNTRIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
        </div>

        <div>
           <label className="block text-slate-400 text-sm font-semibold mb-2 uppercase tracking-wide">
             Mode
           </label>
           <button
             onClick={() => onToggleContinuous(!isContinuous)}
             // Allowed to toggle during playback to enable queuing
             className={`w-full flex items-center justify-between p-3 rounded border transition-all ${
                isContinuous 
                ? 'bg-red-900/30 border-red-500 text-white' 
                : 'bg-slate-900 border-slate-700 text-slate-400 hover:border-slate-600'
             }`}
           >
             <span className="flex items-center gap-2 font-medium">
               <Repeat size={18} className={isContinuous ? "text-red-400" : ""} />
               Continuous Loop
             </span>
             <div className={`w-10 h-5 rounded-full relative transition-colors ${isContinuous ? 'bg-red-600' : 'bg-slate-700'}`}>
               <div className={`absolute top-1 w-3 h-3 bg-white rounded-full transition-transform ${isContinuous ? 'left-6' : 'left-1'}`}></div>
             </div>
           </button>
           <p className="text-xs text-slate-500 mt-2">
             {isContinuous ? "24/7 Mode: Automatically fetches and plays new stories." : "Single Report: Plays one news segment and stops."}
           </p>
        </div>

        {!isContinuous && (
          <div>
            <label className="block text-slate-400 text-sm font-semibold mb-2 uppercase tracking-wide">
              Select Topic
            </label>
            <div className="flex flex-wrap gap-2">
              {TOPICS.map((t) => (
                <button
                  key={t}
                  onClick={() => setSelectedTopic(t)}
                  disabled={isLoading || isPlaying}
                  className={`px-3 py-1.5 text-sm rounded-full transition-all ${
                    selectedTopic === t
                      ? 'bg-red-600 text-white shadow-lg shadow-red-900/50'
                      : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>
        )}

        <button
          onClick={handleStart}
          disabled={isLoading || (isPlaying && isContinuous)} // Only disable if playing continuous, allow starting new if single or changing modes (if we handled interrupt)
          className={`w-full mt-6 py-4 rounded font-bold uppercase tracking-widest transition-all flex items-center justify-center gap-2 ${
            isLoading
              ? 'bg-slate-700 cursor-not-allowed text-slate-400'
              : (isPlaying && isContinuous)
              ? 'bg-green-600 cursor-default text-white'
              : 'bg-red-600 hover:bg-red-700 text-white shadow-lg hover:shadow-red-900/50'
          }`}
        >
          {isLoading ? (
            <>
              <Loader2 className="animate-spin" size={20} />
              {appState === AppState.BUFFERING ? 'Fetching Next Story...' : 'Initializing...'}
            </>
          ) : (isPlaying && isContinuous) ? (
            <>
              <Radio size={20} />
              On Air
            </>
          ) : (
            <>
              <Play size={20} fill="currentColor" />
              Start Broadcast
            </>
          )}
        </button>
      </div>
    </div>
  );
};

export default Controls;