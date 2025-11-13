import { GoogleGenAI, GenerateContentResponse, GroundingChunk } from "@google/genai";
import type { FormData, Idea } from '../types';

// FIX: Removed 'as string' type assertion to align with SDK guidelines.
// The environment variable is expected to be set.
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export const generateScoutIdeas = async (formData: FormData, pinnedIdeaTitles: string[]): Promise<{ ideas: Idea[], sources: GroundingChunk[] }> => {

  let exclusionPrompt = '';
  if (pinnedIdeaTitles.length > 0) {
    exclusionPrompt = `\n\nWICHTIG: Generiere bitte keine Ideen, deren Titel den bereits gespeicherten Ideen ähneln. Hier sind die Titel der gespeicherten Ideen: "${pinnedIdeaTitles.join('", "')}".`;
  }
  
  let keywordPrompt = '';
  if (formData.keyword && formData.keyword.trim() !== '') {
    keywordPrompt = `\n- Berücksichtige das folgende Schlagwort als thematische Inspiration: "${formData.keyword.trim()}"`;
  }


  // FIX: Updated prompt to request a structured text format instead of JSON,
  // as JSON parsing is unreliable with the `googleSearch` tool.
  const prompt = `Du bist ein erfahrener Pfadfinderleiter in Deutschland. Deine Aufgabe ist es, kreative und passende Gruppenstunden-Ideen zu generieren.

Erstelle genau 5 Ideen für eine Pfadfindergruppe basierend auf den folgenden Kriterien:
- Altersgruppe: ${formData.ageGroup} (${formData.ageGroup === 'Meute' ? '6-10 Jahre' : '10-14 Jahre'})
- Anzahl der Kinder: ${formData.childCount}
- Ort: ${formData.location}
- Jahreszeit: ${formData.season}
- Vorbereitungszeit vorhanden: ${formData.preparation ? 'Ja' : 'Nein'}${keywordPrompt}

Gib deine Antwort in einem strukturierten Format zurück. Verwende "%%" als Trennzeichen zwischen Titel und Beschreibung, und "&&" als Trennzeichen zwischen den einzelnen Ideen.
Beispielformat:
Titel Idee 1%%Beschreibung Idee 1&&Titel Idee 2%%Beschreibung Idee 2&&...${exclusionPrompt}`;

  try {
    const response: GenerateContentResponse = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
      config: {
        // `responseMimeType` and `responseSchema` are not allowed when using the `googleSearch` tool.
        tools: [{ googleSearch: {} }],
      },
    });

    // FIX: Replaced fragile JSON.parse with robust string splitting based on the new prompt format.
    const ideasText = response.text.trim();
    const ideas: Idea[] = ideasText.split('&&')
      .map(ideaStr => {
        const parts = ideaStr.split('%%');
        if (parts.length === 2) {
          return {
            titel: parts[0].trim(),
            beschreibung: parts[1].trim(),
          };
        }
        return null;
      })
      .filter((idea): idea is Idea => idea !== null && idea.titel !== '' && idea.beschreibung !== '');
    
    const sources = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
    
    return { ideas, sources };
  } catch (error) {
    console.error("Error generating scout ideas:", error);
    throw new Error("Fehler bei der Ideengenerierung. Bitte versuchen Sie es erneut.");
  }
};

export const elaborateIdea = async (idea: Idea, formData: FormData): Promise<string> => {
  const prompt = `Du bist ein erfahrener Pfadfinderleiter in Deutschland. Deine Aufgabe ist es, eine gegebene Idee für eine Gruppenstunde detailliert auszuarbeiten.

Arbeite die folgende Idee aus:
Titel: "${idea.titel}"
Beschreibung: "${idea.beschreibung}"

Erstelle einen vollständigen Plan für eine 60-minütige Gruppenstunde. Berücksichtige dabei die folgenden Rahmenbedingungen:
- Altersgruppe: ${formData.ageGroup} (${formData.ageGroup === 'Meute' ? '6-10 Jahre' : '10-14 Jahre'})
- Anzahl der Kinder: ${formData.childCount}
- Ort: ${formData.location}
- Jahreszeit: ${formData.season}
- Vorbereitungszeit vorhanden: ${formData.preparation ? 'Ja' : 'Nein'}

Gliedere deine Antwort in die folgenden Abschnitte und formatiere sie als Markdown mit fetten Überschriften:
- **Ziel der Stunde:** (Was sollen die Kinder lernen oder erleben?)
- **Materialliste:** (Eine Aufzählung aller benötigten Materialien)
- **Vorbereitung:** (Was muss vor der Stunde erledigt werden? Falls keine Vorbereitung möglich ist, sollte hier stehen "Keine Vorbereitung nötig.")
- **Ablauf (ca. 90 Minuten):** (Ein detaillierter Zeitplan, z.B. in 15-Minuten-Schritten, vom Anfang bis zum Ende der Stunde)
- **Pädagogische Hinweise:** (Tipps zum Umgang mit der Gruppe, mögliche Schwierigkeiten oder Variationen)
`;

  try {
    const response: GenerateContentResponse = await ai.models.generateContent({
      model: "gemini-2.5-pro", // Using Pro for more complex, detailed planning
      contents: prompt,
    });
    return response.text;
  } catch (error) {
    console.error("Error elaborating idea:", error);
    throw new Error("Fehler bei der Ausarbeitung der Idee. Bitte versuchen Sie es erneut.");
  }
};
