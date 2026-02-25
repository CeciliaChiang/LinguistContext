import { GoogleGenAI, Type } from "@google/genai";
import { Language, Scene, DifficultyLevel } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export const generateScenes = async (query: string, targetLanguage: Language, level: DifficultyLevel): Promise<Scene[]> => {
  let systemInstruction = "";
  let tools: any[] = [];

  if (level === 'EASY') {
    systemInstruction = `You are a language learning assistant. Generate daily conversation scenes for the topic: "${query}" in ${targetLanguage}. 
    Focus on simple sentence patterns (CEFR A1-B1) and high-frequency expressions. 
    Examples: Talking about school, teachers, or sharing simple opinions. 
    Do NOT use external search.`;
  } else if (level === 'MEDIUM') {
    systemInstruction = `You are an exam preparation assistant (IELTS, TOEFL, PTE). Generate exam-style contexts for the topic: "${query}" in ${targetLanguage}. 
    Focus on argumentative sentences, opinion expressions, and structured language (reasoning, contrast, concession). 
    Provide content suitable for academic discussion.`;
  } else if (level === 'HARD') {
    systemInstruction = `You are a linguistic researcher. Use Google Search to find REAL-WORLD corpus/news related to "${query}" in ${targetLanguage} from reputable sources like BBC, tech news, or educational journals. 
    Extract actual sentences and contexts. 
    Filter for advanced difficulty (CEFR B2+). 
    Clean the text from ads or noise. 
    Organize the findings into structured scenes.`;
    tools = [{ googleSearch: {} }];
  }

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: `Generate 3-5 distinct scenes for the topic: "${query}" in ${targetLanguage} at ${level} level. 
    For each scene, include a title, a brief description, 3 core sentences, a short dialogue (2-4 turns), and 2-3 extension phrases.`,
    config: {
      systemInstruction,
      tools,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            description: { type: Type.STRING },
            coreSentences: { type: Type.ARRAY, items: { type: Type.STRING } },
            dialogue: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  speaker: { type: Type.STRING },
                  text: { type: Type.STRING }
                },
                required: ["speaker", "text"]
              }
            },
            extensions: { type: Type.ARRAY, items: { type: Type.STRING } }
          },
          required: ["title", "description", "coreSentences", "dialogue", "extensions"]
        }
      }
    }
  });

  return JSON.parse(response.text || "[]");
};

export const translateText = async (text: string, targetLanguages: Language[]): Promise<Record<string, string>> => {
  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: `Translate the following text into ${targetLanguages.join(", ")}: "${text}". 
    Return the translations in a JSON object where keys are the language names.`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: targetLanguages.reduce((acc, lang) => ({
          ...acc,
          [lang]: { type: Type.STRING }
        }), {})
      }
    }
  });

  return JSON.parse(response.text || "{}");
};

export const analyzeSentence = async (sentence: string, language: Language) => {
  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: `Analyze this ${language} sentence: "${sentence}". 
    Provide:
    1. Grammar correction (if needed).
    2. Explanation of errors or improvements.
    3. A more natural/advanced version of the expression.`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          corrected: { type: Type.STRING },
          explanation: { type: Type.STRING },
          enhanced: { type: Type.STRING }
        },
        required: ["corrected", "explanation", "enhanced"]
      }
    }
  });

  return JSON.parse(response.text || "{}");
};

export const getWordDetails = async (word: string, sourceLang: Language) => {
  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: `Provide detailed linguistic information for the word "${word}" in ${sourceLang}.
    Include translations to English, German, Latin, and Chinese.
    Include Part of Speech, Etymology, 3 common collocations, and 2 example sentences.`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          translations: {
            type: Type.OBJECT,
            properties: {
              English: { type: Type.STRING },
              German: { type: Type.STRING },
              Latin: { type: Type.STRING },
              Chinese: { type: Type.STRING }
            }
          },
          pos: { type: Type.STRING },
          etymology: { type: Type.STRING },
          collocations: { type: Type.ARRAY, items: { type: Type.STRING } },
          examples: { type: Type.ARRAY, items: { type: Type.STRING } }
        },
        required: ["translations", "pos", "collocations", "examples"]
      }
    }
  });

  return JSON.parse(response.text || "{}");
};
