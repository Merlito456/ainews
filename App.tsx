import React, { useState, useRef, useEffect, useCallback } from 'react';
import { fetchNewsScript, generateNewsAudio, generateAnchorImage } from './services/geminiService';
import { decodeBase64, decodeAudioData, NewsAudioEngine } from './utils/audioUtils';
import Controls from './components/Controls';
import Teleprompter from './components/Teleprompter';
import VerificationPanel from './components/VerificationPanel';
import { AppState, NewsData } from './types';
import { Tv, AlertTriangle, Radio, PanelLeftClose, PanelLeftOpen, Volume2 } from 'lucide-react';

// Expanded topics to cover "Daily Life" aspects
const TOPICS_ROTATION = [
  "Local News", 
  "Crime & Safety", 
  "Politics", 
  "Global Economy", 
  "Technology", 
  "Sports", 
  "Lifestyle", 
  "Health", 
  "Education", 
  "Environment", 
  "Traffic & Commute", 
  "World Events"
];

const App: React.FC = () => {
  const [appState, setAppState] = useState<AppState>(AppState.IDLE);
  const [newsData, setNewsData] = useState<NewsData | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showSidebar, setShowSidebar] = useState(true);
  
  // Continuous Mode State
  const [isContinuous, setIsContinuous] = useState(false);
  const isContinuousRef = useRef(false);

  // Sync state to ref for async access
  useEffect(() => {
    isContinuousRef.current = isContinuous;
  }, [isContinuous]);

  const newsQueueRef = useRef<NewsData[]>([]);
  const currentCountryRef = useRef<string>("Philippines");
  const topicIndexRef = useRef(0);
  const anchorImageRef = useRef<string | undefined>(undefined); // Cache the anchor image
  
  // Audio State
  const audioContextRef = useRef<AudioContext | null>(null);
  const audioSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const bgmEngineRef = useRef<NewsAudioEngine | null>(null);
  
  const [isPlaying, setIsPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const startTimeRef = useRef<number>(0);
  const animationFrameRef = useRef<number>(0);

  const initAudioContext = () => {
    if (!audioContextRef.current) {
      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      bgmEngineRef.current = new NewsAudioEngine(audioContextRef.current);
    }
    if (audioContextRef.current.state === 'suspended') {
      audioContextRef.current.resume();
    }
  };

  // --- Core News Fetching Logic ---

  // Fetches a single story and adds it to the queue (or returns it)
  const fetchSingleStory = async (country: string, topic: string): Promise<NewsData> => {
    // 1. Get Script
    const data = await fetchNewsScript(country, topic);
    
    // 2. Reuse anchor image if exists, otherwise generate
    let image = anchorImageRef.current;
    if (!image) {
       image = await generateAnchorImage(country);
       anchorImageRef.current = image;
    }
    data.anchorImage = image;

    // 3. Generate Audio
    const audio = await generateNewsAudio(data.script);
    data.audioBase64 = audio;

    return data;
  };

  // Adds the next story in rotation to the queue
  const queueNextStory = async () => {
      try {
        const nextTopic = TOPICS_ROTATION[topicIndexRef.current % TOPICS_ROTATION.length];
        topicIndexRef.current += 1;
        
        console.log(`Background fetching: ${nextTopic} for ${currentCountryRef.current}`);
        const data = await fetchSingleStory(currentCountryRef.current, nextTopic);
        newsQueueRef.current.push(data);
        console.log("Story added to queue. Queue length:", newsQueueRef.current.length);
      } catch (e) {
        console.error("Background fetch failed", e);
        // Don't halt everything, just try again next loop
      }
  };

  // --- Orchestration ---

  const handleStartBroadcast = useCallback(async (country: string, initialTopic: string, continuous: boolean) => {
    try {
      setErrorMessage(null);
      initAudioContext();
      stopAudio(); // Reset TTS
      
      // Start Background Music
      bgmEngineRef.current?.start();

      // Update refs and state
      setIsContinuous(continuous);
      isContinuousRef.current = continuous;
      
      currentCountryRef.current = country;
      newsQueueRef.current = []; // Clear queue
      topicIndexRef.current = 0; // Reset rotation
      anchorImageRef.current = undefined; // Reset anchor for new country

      setAppState(AppState.FETCHING_NEWS);

      // 1. Fetch First Story immediately
      const firstTopic = continuous ? TOPICS_ROTATION[0] : initialTopic;
      if (continuous) topicIndexRef.current = 1; // Advance if rotating

      // Fetch first story
      const firstStory = await fetchSingleStory(country, firstTopic);
      
      // 2. Play it
      playNewsItem(firstStory);

      // 3. If continuous, immediately start fetching the NEXT one in background
      if (continuous) {
         queueNextStory();
      }

    } catch (error: any) {
      console.error(error);
      setErrorMessage(error.message || "Broadcast initialization failed.");
      setAppState(AppState.ERROR);
      bgmEngineRef.current?.stop();
    }
  }, []);

  const playNewsItem = async (data: NewsData) => {
    setNewsData(data); // Update UI
    setAppState(AppState.PLAYING);
    
    if (data.audioBase64) {
        await playAudio(data.audioBase64);
    }
  };

  const onPlaybackEnded = () => {
     setIsPlaying(false);
     
     if (isContinuousRef.current) {
        processQueue();
     } else {
        setAppState(AppState.IDLE);
        // Stop music if single story mode ended
        bgmEngineRef.current?.stop();
     }
  };

  const processQueue = async () => {
     // Check if we have a story ready
     if (newsQueueRef.current.length > 0) {
        const nextStory = newsQueueRef.current.shift();
        if (nextStory) {
            playNewsItem(nextStory);
            // Replenish queue
            queueNextStory();
            return;
        }
     }

     // Queue is empty? State = Buffering and force fetch
     setAppState(AppState.BUFFERING);
     // Note: We do NOT stop bgmEngine here. We let the tension music play while buffering.
     
     // Force fetch
     try {
        await queueNextStory();
        processQueue(); 
     } catch (e) {
        setErrorMessage("Signal lost. Reconnecting satellite...");
        setAppState(AppState.ERROR);
        bgmEngineRef.current?.stop();
     }
  };


  // --- Audio Engine (TTS) ---

  const playAudio = async (base64Audio: string) => {
    if (!audioContextRef.current) return;

    try {
      const rawBytes = decodeBase64(base64Audio);
      const buffer = await decodeAudioData(rawBytes, audioContextRef.current);

      const source = audioContextRef.current.createBufferSource();
      source.buffer = buffer;
      source.connect(audioContextRef.current.destination);
      
      source.onended = () => {
        stopAudio();
        onPlaybackEnded();
      };

      audioSourceRef.current = source;
      
      setDuration(buffer.duration);
      setIsPlaying(true);
      
      startTimeRef.current = audioContextRef.current.currentTime;
      source.start();

      // Timer loop
      const updateTimer = () => {
        if (audioContextRef.current && audioSourceRef.current) { // Only if still playing
          const now = audioContextRef.current.currentTime;
          const elapsed = now - startTimeRef.current;
          setCurrentTime(Math.min(elapsed, buffer.duration));
          
          if (elapsed < buffer.duration) {
            animationFrameRef.current = requestAnimationFrame(updateTimer);
          }
        }
      };
      updateTimer();

    } catch (e) {
      console.error("Audio playback error", e);
      setErrorMessage("Audio stream error.");
      onPlaybackEnded(); 
    }
  };

  const stopAudio = () => {
    if (audioSourceRef.current) {
      try {
        audioSourceRef.current.stop();
        audioSourceRef.current.onended = null;
      } catch (e) { /* ignore */ }
      audioSourceRef.current = null;
    }
    cancelAnimationFrame(animationFrameRef.current);
    setIsPlaying(false);
    setCurrentTime(0);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-950 text-white overflow-hidden">
      {/* Header */}
      <header className="h-16 bg-slate-900 border-b border-slate-800 flex items-center justify-between px-6 z-20 shadow-lg relative">
        <div className="flex items-center gap-3">
            {/* Sidebar Toggle */}
            <button 
              onClick={() => setShowSidebar(!showSidebar)}
              className="p-2 hover:bg-slate-800 rounded text-slate-400 hover:text-white transition-colors mr-2"
              title={showSidebar ? "Hide Controls (Full Screen)" : "Show Controls"}
            >
              {showSidebar ? <PanelLeftClose size={20} /> : <PanelLeftOpen size={20} />}
            </button>

            <div className="bg-red-600 p-2 rounded text-white font-bold tracking-tighter shadow-red-600/50 shadow-sm">
                LIVE
            </div>
            <h1 className="text-xl font-headline tracking-wide font-bold flex items-center gap-2">
                <Tv className="text-slate-400" />
                AI NEWSROOM
            </h1>
        </div>
        <div className="flex items-center gap-4 text-sm text-slate-400 font-mono">
           <span className="flex items-center gap-1">
             <div className={`w-2 h-2 rounded-full ${isPlaying ? 'bg-red-500 animate-pulse' : 'bg-slate-600'}`}></div>
             {appState === AppState.BUFFERING ? 'STANDBY' : isPlaying ? 'ON AIR' : 'OFF AIR'}
           </span>
           <span className="hidden md:inline text-xs opacity-50">Gemini 2.5 Flash • 24/7 Realtime</span>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex flex-col md:flex-row h-[calc(100vh-64px)]">
        
        {/* Left Control Panel - Using hidden class instead of unmounting to preserve state */}
        <div className={`${showSidebar ? 'w-full md:w-96 p-6 border-r' : 'w-0 p-0 border-none overflow-hidden'} transition-[width] duration-300 bg-slate-900 border-slate-800 flex flex-col z-30 shadow-2xl flex-shrink-0`}>
            {/* Inner container to maintain width during transition and prevent layout thrashing */}
            <div className={`w-full md:w-80 ${showSidebar ? 'opacity-100' : 'opacity-0'} transition-opacity duration-200 delay-100 flex flex-col h-full overflow-y-auto`}>
                <Controls 
                    onGenerate={handleStartBroadcast} 
                    appState={appState}
                    isContinuous={isContinuous}
                    onToggleContinuous={setIsContinuous}
                />
                
                {errorMessage && (
                    <div className="mt-4 p-4 bg-red-900/20 border border-red-800 rounded text-red-200 text-sm flex items-start gap-2 animate-in fade-in slide-in-from-top-2">
                        <AlertTriangle size={16} className="mt-0.5 flex-shrink-0" />
                        {errorMessage}
                    </div>
                )}

                {newsData && (
                    <VerificationPanel chunks={newsData.groundingChunks} />
                )}
                
                {isContinuous && (
                    <div className="mt-4 p-3 bg-slate-800 rounded border border-slate-700">
                        <p className="text-xs text-slate-400 uppercase font-bold mb-2">Up Next in Queue</p>
                        <div className="space-y-2">
                            {newsQueueRef.current.length === 0 ? (
                                <div className="text-xs text-slate-500 italic">Fetching stories...</div>
                            ) : (
                                newsQueueRef.current.map((n, i) => (
                                    <div key={i} className="text-xs text-slate-300 truncate">• {n.headline}</div>
                                ))
                            )}
                        </div>
                    </div>
                )}

                <div className="mt-auto pt-6 text-xs text-slate-600 text-center">
                    Powered by Google Gemini
                </div>
            </div>
        </div>

        {/* Right Studio Area */}
        <div className="flex-1 relative bg-black flex flex-col min-w-0">
           {/* Ticker Tape with Blue Box Label */}
           <div className="h-10 bg-red-700 flex items-center relative z-40 shadow-xl border-b border-red-800 overflow-hidden">
              {/* Blue Label Box */}
              <div className="h-full bg-blue-800 flex items-center px-6 shadow-[4px_0_10px_rgba(0,0,0,0.3)] z-20 shrink-0 relative">
                  <span className="font-bold uppercase tracking-widest text-sm text-white drop-shadow-md whitespace-nowrap">Breaking News</span>
              </div>

              {/* Marquee Container */}
              <div className="flex-1 h-full relative overflow-hidden bg-red-700">
                  <div className="animate-marquee whitespace-nowrap text-sm font-medium text-white/90 absolute top-1/2 -translate-y-1/2 left-0 flex items-center">
                    <span className="mx-4">
                        {appState === AppState.BUFFERING ? "INCOMING TRANSMISSION..." : (newsData ? newsData.headline : "Connecting to satellite...")} 
                    </span>
                    <span className="mx-8 text-red-300">•</span> 
                    <span className="mx-4">
                        {newsData ? (newsData.topic?.toUpperCase() || "GENERAL") : "STANDBY"}
                    </span>
                    <span className="mx-8 text-red-300">•</span>
                    <span className="mx-4">
                        {new Date().toLocaleDateString()} {new Date().toLocaleTimeString()}
                    </span>
                  </div>
              </div>
           </div>

           {/* Teleprompter / Studio Screen */}
           <div className="flex-1 relative overflow-hidden bg-slate-950">
             <Teleprompter 
                newsData={newsData} 
                isPlaying={isPlaying} 
                duration={duration} 
                currentTime={currentTime}
                appState={appState}
             />
             
             {/* Sound Indicator Overlay (Optional Visual) */}
             {isPlaying && (
                 <div className="absolute top-6 left-6 z-20 pointer-events-none opacity-40">
                    <div className="flex items-end gap-1 h-6">
                        <div className="w-1 bg-white animate-[bounce_0.8s_infinite] h-2"></div>
                        <div className="w-1 bg-white animate-[bounce_1.1s_infinite] h-4"></div>
                        <div className="w-1 bg-white animate-[bounce_1.3s_infinite] h-6"></div>
                        <div className="w-1 bg-white animate-[bounce_0.9s_infinite] h-3"></div>
                    </div>
                 </div>
             )}
             
             {/* Old TV CRT Effect Overlay */}
             <div className="absolute inset-0 pointer-events-none z-50 opacity-5 bg-[linear-gradient(rgba(18,16,16,0)_50%,rgba(0,0,0,0.25)_50%),linear-gradient(90deg,rgba(255,0,0,0.06),rgba(0,255,0,0.02),rgba(0,0,255,0.06))] bg-[length:100%_2px,3px_100%] bg-repeat"></div>
             <div className="absolute inset-0 pointer-events-none z-50 shadow-[inset_0_0_150px_rgba(0,0,0,0.8)]"></div>
           </div>
           
           {/* Mobile-only control hint */}
           <div className="md:hidden absolute bottom-20 left-4 z-50 opacity-50 pointer-events-none">
              {!isPlaying && !isContinuous && (
                  <div className="bg-black/50 text-white text-xs px-2 py-1 rounded">Use Desktop for controls</div>
              )}
           </div>
        </div>

      </main>

      <style>{`
        .animate-marquee {
          animation: marquee 25s linear infinite;
        }
        @keyframes marquee {
          0% { transform: translateX(0); }
          100% { transform: translateX(-100%); }
        }
        /* Override marquee keyframes to handle full width better if needed, 
           but simple translateX usually works if the content is wide enough.
           For a robust endless loop, duplicate content is usually needed, 
           but for this simpler version, we just let it scroll.
        */
        @keyframes marquee {
            0% { transform: translateX(100%); }
            100% { transform: translateX(-100%); }
        }
      `}</style>
    </div>
  );
};

export default App;