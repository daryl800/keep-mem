  export interface MemoryItem {
    category?: string;
    categoryIcon?: string;
    transcription: string;
    mainEvent: string;
    reminderDatetime?: string;
    isReminder?: boolean;
    isQuery?: boolean;
    location?: string[];
    tags?: string[];
    eventCreatedAt?: string; // serialized datetime
    originalVoice_Url?: string;
    sourceLang?: string;
    userId?: string;
    reflection: string;
  }
