import React, { useEffect, useRef, useMemo } from 'react';
import { NewsData, AppState } from '../types';

interface TeleprompterProps {
  newsData: NewsData | null;
  isPlaying: boolean;
  duration: number; // Duration of audio in seconds
  currentTime: number; // Current playback time
  appState?: AppState; // Optional for backward compatibility if needed, but we will use it
}

const Teleprompter: React.FC<TeleprompterProps> = ({ newsData, isPlaying, duration, currentTime, appState }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const activeRef = useRef<HTMLParagraphElement>(null);

  // Split script into sentences for "lyrics" mode
  const sentences = useMemo(() => {
    if (!newsData?.script) return [];
    // Split by punctuation, keeping the punctuation attached to the sentence
    return newsData.script.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [newsData.script];
  }, [newsData?.script]);

  // Calculate active sentence index based on time approximation
  const activeIndex = useMemo(() => {
    // If buffering or idle, reset or hold?
    if (!isPlaying && currentTime === 0) return 0;
    if (duration === 0 || !newsData?.script) return 0;
    
    const totalLength = newsData.script.length;
    const progress = currentTime / duration;
    // Estimate current character position
    const currentCharField = Math.floor(progress * totalLength);

    let charCount = 0;
    for (let i = 0; i < sentences.length; i++) {
      charCount += sentences[i].length;
      // If we are within this sentence
      if (charCount >= currentCharField) return i;
    }
    return sentences.length - 1;
  }, [isPlaying, duration, currentTime, newsData, sentences]);

  // Auto-scroll to center the active element
  useEffect(() => {
    if (activeRef.current && containerRef.current) {
        activeRef.current.scrollIntoView({
            behavior: 'smooth',
            block: 'center',
            inline: 'center'
        });
    } else if (containerRef.current && activeIndex === 0) {
        // Reset to top
        containerRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [activeIndex]);

  if (!newsData) {
    return (
      <div className="h-full flex items-center justify-center bg-slate-950 relative overflow-hidden">
        {/* Animated background placeholder */}
        <div className="absolute inset-0 opacity-20 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-blue-900 via-slate-900 to-black"></div>
        <div className="text-center z-10">
          <p className="text-6xl mb-4 opacity-10 font-headline font-bold uppercase tracking-tighter">AI News</p>
          <div className="inline-block px-4 py-2 border border-slate-700 rounded-full">
            <p className="text-sm text-slate-500 animate-pulse">Waiting for broadcast...</p>
          </div>
        </div>
      </div>
    );
  }

  // Fade out text during buffering/transitions
  const isContentVisible = appState !== AppState.BUFFERING && appState !== AppState.FETCHING_NEWS;

  return (
    <div className="relative h-full w-full bg-black overflow-hidden group font-sans">
      {/* 1. Anchor Background Layer - Persists across states */}
      {newsData.anchorImage ? (
         <div className="absolute inset-0 z-0">
             <img 
               src={`data:image/png;base64,${newsData.anchorImage}`} 
               alt="AI Anchor" 
               className="w-full h-full object-cover opacity-60 transition-transform duration-[60s] ease-linear scale-110 group-hover:scale-125"
             />
             <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-black/60 to-black/90"></div>
         </div>
      ) : (
         <div className="absolute inset-0 z-0 bg-slate-900 flex items-center justify-center">
            <span className="text-slate-700">Audio Only Mode</span>
         </div>
      )}

      {/* 2. Lyrics Style Teleprompter */}
      <div className={`absolute inset-0 z-10 flex flex-col items-center justify-center px-4 md:px-20 text-center transition-opacity duration-700 ${isContentVisible ? 'opacity-100' : 'opacity-0'}`}>
          <div 
             ref={containerRef}
             className="h-[60vh] w-full max-w-5xl overflow-y-hidden no-scrollbar flex flex-col items-center py-[30vh]"
          >
              {sentences.map((sentence, index) => {
                  const isActive = index === activeIndex;
                  
                  return (
                      <p 
                        key={index}
                        ref={isActive ? activeRef : null}
                        className={`
                            transition-all duration-500 ease-in-out my-3 px-6 py-2 rounded-xl
                            ${isActive 
                                ? 'text-2xl md:text-4xl font-bold text-yellow-300 scale-105 bg-black/40 backdrop-blur-md shadow-2xl border-l-4 border-red-500' 
                                : 'text-lg md:text-2xl font-medium text-slate-400 blur-[1px] scale-95 opacity-50'
                            }
                        `}
                      >
                        {sentence.trim()}
                      </p>
                  );
              })}
          </div>
      </div>
      
      {/* 3. Headline Overlay (TV Style Bottom Third) */}
      <div className={`absolute bottom-0 left-0 right-0 z-20 p-8 bg-gradient-to-t from-black via-black/90 to-transparent transition-all duration-500 ${isContentVisible ? 'translate-y-0 opacity-100' : 'translate-y-10 opacity-0'}`}>
         <div className="flex items-end gap-4 max-w-4xl mx-auto">
             <div className="h-16 w-1 bg-red-600 rounded-full"></div>
             <div>
                <h1 className="text-xl md:text-3xl font-headline font-bold text-white uppercase tracking-wider drop-shadow-md leading-none mb-1">
                    {newsData.headline}
                </h1>
                <p className="text-red-400 font-mono text-sm uppercase tracking-widest">
                    {newsData.topic || "BREAKING NEWS"} • {new Date().toLocaleTimeString()}
                </p>
             </div>
         </div>
      </div>

      {/* 4. Live Badge */}
      <div className="absolute top-6 right-6 z-20 flex flex-col items-end gap-2">
         <div className="bg-red-600/90 text-white text-xs font-bold px-3 py-1 rounded uppercase tracking-widest backdrop-blur-md shadow-lg animate-pulse flex items-center gap-2">
            <span className="w-2 h-2 bg-white rounded-full animate-ping"></span>
            LIVE
         </div>
         {appState === AppState.BUFFERING && (
            <div className="bg-yellow-500/90 text-black text-[10px] font-bold px-2 py-0.5 rounded backdrop-blur-md animate-pulse">
                INCOMING FEED...
            </div>
         )}
      </div>
    </div>
  );
};

export default Teleprompter;