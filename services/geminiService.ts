import { GoogleGenAI, Modality } from "@google/genai";
import { NewsData, GroundingChunk } from "../types";

const API_KEY = process.env.API_KEY || '';

if (!API_KEY) {
  console.error("API_KEY is missing. Please set it in your environment.");
}

// Fetch verified news script
export const fetchNewsScript = async (country: string, topic: string = 'general'): Promise<NewsData> => {
  const ai = new GoogleGenAI({ apiKey: API_KEY });
  
  const languageInstruction = country === "Philippines" 
    ? "Write the script in Tagalog (Filipino). Ensure it sounds natural for a local TV news broadcast." 
    : "Write the script in English.";

  const timestamp = new Date().toLocaleString();

  // Optimization: Request JSON to get both script and headline in ONE call.
  // Note: We cannot use responseMimeType: "application/json" combined with tools: [googleSearch]
  // So we rely on the prompt to format the output as JSON.
  const prompt = `
    Current Date/Time: ${timestamp}
    Role: You are a senior investigative news anchor for a premium global news network.
    Task: Write a detailed, in-depth news report about the single most significant verified ${topic} news story in ${country} right now.
    
    Guidance:
    - Scope: Do not just read headlines. Provide a deep dive into ONE specific story.
    - Narrative: Explain the context, the 'Why', the 'How', specific figures, and potential future implications. 
    - Structure: Start with a strong hook, provide detailed body paragraphs with verified facts, and end with a sign-off.
    - Verification: Use Google Search to find specific details, direct quotes, accurate numbers, and verified facts from the last 24 hours.
    
    Constraints:
    1. Language: ${languageInstruction}
    2. Topic: ${topic}
    3. Length: Long-form narrative. Approximately 200-300 words. (Roughly 2 minutes spoken).
    4. Style: Professional, authoritative, immersive. Spoken-word optimized. NO formatting, NO markdown, NO [brackets].
    5. Headline: Max 5 words. Uppercase. Snappy.
    
    Output Format (Strict JSON only):
    {
      "headline": "THE SNAPPY HEADLINE",
      "script": "The spoken script goes here..."
    }
  `;

  try {
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
        config: {
          tools: [{ googleSearch: {} }],
          // responseMimeType: "application/json", // Removed due to conflict with Google Search tool
          systemInstruction: "You are a live news anchor. Prioritize deep, verified, and comprehensive reporting. Always return valid JSON."
        },
      });

      let responseText = response.text || "{}";
      
      // Clean up markdown code blocks if present (common when not using JSON mode)
      responseText = responseText.replace(/```json/g, '').replace(/```/g, '').trim();

      let parsedData = { headline: "BREAKING NEWS", script: "We are connecting to the field for updates." };
      
      try {
          parsedData = JSON.parse(responseText);
      } catch (jsonError) {
          console.error("JSON Parsing failed, falling back to raw text", jsonError);
          // Fallback if model returns raw text despite instructions
          parsedData.script = responseText;
          parsedData.headline = "UPDATE";
      }

      // Extract grounding metadata
      const groundingChunks = (response.candidates?.[0]?.groundingMetadata?.groundingChunks as GroundingChunk[]) || [];

      return {
        headline: parsedData.headline || "BREAKING NEWS",
        script: parsedData.script,
        groundingChunks,
        topic
      };

  } catch (error) {
      console.error("Gemini API Error:", error);
      throw new Error("Failed to fetch news data. Please check your connection or API key.");
  }
};

// Generate TTS Audio
export const generateNewsAudio = async (text: string): Promise<string> => {
  const ai = new GoogleGenAI({ apiKey: API_KEY });

  // Clean text for TTS (remove any residual markdown or JSON artifacts just in case)
  const cleanText = text.replace(/[{}]/g, '').trim();

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash-preview-tts",
    contents: [{ parts: [{ text: cleanText }] }],
    config: {
      responseModalities: [Modality.AUDIO],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName: 'Fenrir' },
        },
      },
    },
  });

  const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  
  if (!base64Audio) {
    throw new Error("Failed to generate audio data");
  }

  return base64Audio;
};

// Generate Anchor Image
export const generateAnchorImage = async (country: string): Promise<string | undefined> => {
    const ai = new GoogleGenAI({ apiKey: API_KEY });
    
    const prompt = `A professional TV news anchor from ${country} sitting at a desk in a modern broadcast studio. 
    Background: Blurred newsroom screens showing maps of ${country}.
    Lighting: Professional studio lighting, 8k resolution.
    Shot: Medium close-up, facing camera.
    Style: Photorealistic, 8k, high definition news broadcast.`;
  
    try {
        const response = await ai.models.generateContent({
          model: 'gemini-2.5-flash-image',
          contents: { parts: [{ text: prompt }] },
          config: {
              imageConfig: { aspectRatio: "16:9" }
          }
        });
        
        for (const part of response.candidates?.[0]?.content?.parts || []) {
            if (part.inlineData) {
                return part.inlineData.data;
            }
        }
    } catch (e: any) {
        // Handle Rate Limits gracefully
        if (e.message?.includes('429') || e.status === 429 || e.message?.includes('quota')) {
            console.warn(`Anchor Image Quota Exceeded for ${country}. Proceeding in Audio-Only mode.`);
            return undefined;
        }
        console.error("Failed to generate anchor image", e);
        return undefined;
    }
    return undefined;
  };