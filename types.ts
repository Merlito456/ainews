export interface NewsData {
  headline: string;
  script: string;
  groundingChunks: GroundingChunk[];
  anchorImage?: string;
  audioBase64?: string; // Store audio here for queuing
  topic?: string;
}

export interface GroundingChunk {
  web?: {
    uri?: string;
    title?: string;
  };
}

export enum AppState {
  IDLE = 'IDLE',
  FETCHING_NEWS = 'FETCHING_NEWS', // Initial load
  GENERATING_MEDIA = 'GENERATING_MEDIA', // Initial generation
  READY_TO_PLAY = 'READY_TO_PLAY',
  PLAYING = 'PLAYING',
  BUFFERING = 'BUFFERING', // Waiting for next story in queue
  ERROR = 'ERROR'
}

export interface AudioPlaybackState {
  isPlaying: boolean;
  duration: number; // in seconds
  currentTime: number; // in seconds
}