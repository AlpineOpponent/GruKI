import React, { useState, useCallback, useEffect } from 'react';
import type { FormData, Idea, AgeGroup, Location, Season } from './types';
import { generateScoutIdeas, elaborateIdea } from './services/geminiService';
import { GroundingChunk } from '@google/genai';

type ViewState = 'form' | 'ideas' | 'details' | 'pinboard';
type LoadingState = 'idle' | 'loadingIdeas' | 'loadingDetails';

const getCurrentSeason = (): Season => {
  const month = new Date().getMonth(); // 0-11
  if (month >= 2 && month <= 4) return 'Frühling'; // Mar, Apr, May
  if (month >= 5 && month <= 7) return 'Sommer';   // Jun, Jul, Aug
  if (month >= 8 && month <= 10) return 'Herbst';  // Sep, Oct, Nov
  return 'Winter';                               // Dec, Jan, Feb
};

const seasonIcons: Record<Season, React.ReactNode> = {
  Frühling: <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 7.5a4.5 4.5 0 1 1 4.5 4.5c0 1.5-1.5 4.5-4.5 4.5s-4.5-3-4.5-4.5A4.5 4.5 0 0 1 12 7.5z"/><path d="M12 12v10"/></svg>,
  Sommer: <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>,
  Herbst: <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 20A7 7 0 0 1 7 6l5-4 5 4a7 7 0 0 1-4 14z" /><path d="M11 6L9 2" /></svg>,
  Winter: <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="2" x2="12" y2="22" /><path d="M17 5L7 19" /><path d="M7 5l10 14" /><path d="M2 12h20" /><path d="M19 5l-2 2" /><path d="M5 5l2 2" /><path d="M19 19l-2-2" /><path d="M5 19l2-2" /></svg>,
};

const locationIcons: Record<Location, React.ReactNode> = {
    Indoor: <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>,
    Outdoor: <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22V9"/><path d="M12 9H8a4 4 0 1 0 0-8h8a4 4 0 1 1 0 8h-4z"/></svg>,
};

const SeasonPicker: React.FC<{ value: Season; onChange: (season: Season) => void }> = ({ value, onChange }) => (
    <fieldset className="p-4 border rounded-lg bg-white">
        <legend className="text-lg font-semibold text-stone-700 px-2">Jahreszeit</legend>
        <div className="flex gap-2 mt-2">
            {(['Frühling', 'Sommer', 'Herbst', 'Winter'] as Season[]).map(season => {
                const isSelected = value === season;
                return (
                    <button
                        key={season}
                        type="button"
                        onClick={() => onChange(season)}
                        className={`flex flex-col items-center justify-center gap-2 p-3 border rounded-md cursor-pointer flex-1 transition-colors ${isSelected ? 'bg-emerald-50 border-emerald-500 text-emerald-700' : 'text-stone-600 hover:bg-stone-100 hover:border-stone-300'}`}
                        aria-pressed={isSelected}
                    >
                        <div className="h-6 w-6">{seasonIcons[season]}</div>
                        <span className="font-medium text-sm">{season}</span>
                    </button>
                );
            })}
        </div>
    </fieldset>
);

const LocationPicker: React.FC<{ value: Location; onChange: (location: Location) => void }> = ({ value, onChange }) => (
    <fieldset className="p-4 border rounded-lg bg-white">
        <legend className="text-lg font-semibold text-stone-700 px-2">Ort</legend>
        <div className="flex gap-2 mt-2">
            {(['Indoor', 'Outdoor'] as Location[]).map(location => {
                const isSelected = value === location;
                return (
                    <button
                        key={location}
                        type="button"
                        onClick={() => onChange(location)}
                        className={`flex flex-col items-center justify-center gap-2 p-3 border rounded-md cursor-pointer flex-1 transition-colors ${isSelected ? 'bg-emerald-50 border-emerald-500 text-emerald-700' : 'text-stone-600 hover:bg-stone-100 hover:border-stone-300'}`}
                        aria-pressed={isSelected}
                    >
                        <div className="h-6 w-6">{locationIcons[location]}</div>
                        <span className="font-medium text-sm">{location === 'Indoor' ? 'Drinnen' : 'Draußen'}</span>
                    </button>
                );
            })}
        </div>
    </fieldset>
);

const Header: React.FC<{ onShowPinboard: () => void; pinCount: number }> = ({ onShowPinboard, pinCount }) => (
  <header className="w-full text-center py-6 px-4 bg-white shadow-md relative non-printable">
    <div className="flex justify-center items-center gap-4">
      <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12 text-stone-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m12 2.5-8 8.8c.7 2.1 2.5 3.7 4.8 3.7h6.4c2.3 0 4.1-1.6 4.8-3.7l-8-8.8z"/><path d="m12 2.5 8 8.8"/><path d="M12 22v-3.3"/><path d="M12 2.5 4 11.3"/><path d="m17.5 14-5.5 8-5.5-8"/></svg>
      <div>
          <h1 className="text-3xl md:text-4xl font-bold text-stone-800">Pfadfinder-Ideen-Generator</h1>
          <p className="text-stone-600 mt-1">Kreative Gruppenstunden auf Knopfdruck</p>
      </div>
    </div>
    <button onClick={onShowPinboard} title="Meine Pinnwand anzeigen" className="absolute top-1/2 -translate-y-1/2 right-4 md:right-8 flex items-center gap-2 bg-stone-100 hover:bg-stone-200 text-stone-700 font-semibold py-2 px-4 rounded-lg transition-colors">
        <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 17.5V3.75"/><path d="M5.12 6.34a7.5 7.5 0 1 0 13.76 0"/><path d="M12 21a1.5 1.5 0 0 0 0-3 1.5 1.5 0 0 0 0 3Z"/></svg>
        <span className="hidden md:inline">Pinnwand</span>
        {pinCount > 0 && <span className="bg-emerald-600 text-white text-xs font-bold rounded-full h-5 w-5 flex items-center justify-center">{pinCount}</span>}
    </button>
  </header>
);

const LoadingSpinner: React.FC<{ text: string }> = ({ text }) => (
  <div className="flex flex-col items-center justify-center gap-4 p-8 text-stone-600">
    <svg className="animate-spin h-8 w-8 text-emerald-600" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
    </svg>
    <p className="text-lg font-medium">{text}</p>
  </div>
);

const ChildCountSlider: React.FC<{ value: number; onChange: (e: React.ChangeEvent<HTMLInputElement>) => void }> = ({ value, onChange }) => {
    const min = 3;
    const max = 20;
    const segments = 20;

    const activeSegments = Math.round(((value - min) / (max - min)) * segments);

    return (
        <div className="p-4 border rounded-lg bg-white">
            <div className="flex justify-between items-center">
                <label htmlFor="childCount" className="text-lg font-semibold text-stone-700">Anzahl Kinder</label>
                <span className="text-xl font-bold text-emerald-600 bg-emerald-100 rounded-lg px-3 py-1 tabular-nums">{value}</span>
            </div>
            <div className="flex items-end justify-between gap-px w-full h-12 mt-4" aria-hidden="true">
                {[...Array(segments)].map((_, i) => (
                    <div
                        key={i}
                        className={`w-full rounded-sm transition-colors duration-150 ${i < activeSegments ? 'bg-emerald-500' : 'bg-stone-200'}`}
                        style={{ height: `${15 + i * 4}%` }}
                    />
                ))}
            </div>
            <input
                id="childCount"
                name="childCount"
                type="range"
                min={min}
                max={max}
                value={value}
                onChange={onChange}
                className="w-full h-2 bg-stone-200 rounded-lg appearance-none cursor-pointer slider-thumb mt-2"
                aria-label="Anzahl Kinder"
            />
        </div>
    );
};


const App: React.FC = () => {
  const [formData, setFormData] = useState<FormData>({
    ageGroup: 'Meute',
    childCount: 5,
    location: 'Outdoor',
    season: getCurrentSeason(),
    preparation: true,
    keyword: '',
  });
  const [ideas, setIdeas] = useState<Idea[]>([]);
  const [pinnedIdeas, setPinnedIdeas] = useState<Idea[]>([]);
  const [selectedIdea, setSelectedIdea] = useState<Idea | null>(null);
  const [detailedIdea, setDetailedIdea] = useState<string>('');
  const [sources, setSources] = useState<GroundingChunk[]>([]);
  
  const [view, setView] = useState<ViewState>('form');
  const [loadingState, setLoadingState] = useState<LoadingState>('idle');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    try {
      const savedPins = localStorage.getItem('pinnedScoutIdeas');
      if (savedPins) {
        setPinnedIdeas(JSON.parse(savedPins));
      }
    } catch (error) {
      console.error("Failed to load pinned ideas from localStorage", error);
      setPinnedIdeas([]);
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('pinnedScoutIdeas', JSON.stringify(pinnedIdeas));
    } catch (error) {
      console.error("Failed to save pinned ideas to localStorage", error);
    }
  }, [pinnedIdeas]);

  const handleFormChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    
    if (type === 'radio') {
      const isBoolean = value === 'true' || value === 'false';
      setFormData(prev => ({
        ...prev,
        [name]: isBoolean ? value === 'true' : value,
      }));
    } else {
        setFormData(prev => ({
        ...prev,
        [name]: (type === 'number' || type === 'range') ? parseInt(value, 10) : value,
        }));
    }
  };

  const handleSeasonChange = (season: Season) => {
    setFormData(prev => ({ ...prev, season }));
  };
  
  const handleLocationChange = (location: Location) => {
    setFormData(prev => ({ ...prev, location }));
  };

  const handleGenerateIdeas = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    setLoadingState('loadingIdeas');
    setError(null);
    try {
      const pinnedIdeaTitles = pinnedIdeas.map(idea => idea.titel);
      const result = await generateScoutIdeas(formData, pinnedIdeaTitles);
      setIdeas(result.ideas);
      setSources(result.sources);
      setView('ideas');
    } catch (err: any) {
      setError(err.message || 'Ein unbekannter Fehler ist aufgetreten.');
    } finally {
      setLoadingState('idle');
    }
  }, [formData, pinnedIdeas]);

  const handleElaborateIdea = useCallback(async (idea: Idea) => {
    setSelectedIdea(idea);
    setLoadingState('loadingDetails');
    setError(null);
    try {
      const result = await elaborateIdea(idea, formData);
      setDetailedIdea(result);
      setView('details');
    } catch (err: any) {
      setError(err.message || 'Ein unbekannter Fehler ist aufgetreten.');
    } finally {
      setLoadingState('idle');
    }
  }, [formData]);

  const handlePinIdea = (ideaToPin: Idea) => {
    if (!pinnedIdeas.some(idea => idea.titel === ideaToPin.titel)) {
      setPinnedIdeas(prev => [...prev, ideaToPin]);
    }
  };
  
  const handleUnpinIdea = (ideaTitle: string) => {
    setPinnedIdeas(prev => prev.filter(idea => idea.titel !== ideaTitle));
  };


  const handleBack = (targetView: ViewState) => {
    setView(targetView);
    setError(null);
    if(targetView === 'ideas'){
        setDetailedIdea('');
        setSelectedIdea(null);
    }
    if (targetView === 'form') {
      setIdeas([]);
      setSources([]);
    }
  };

  const renderContent = () => {
    if (loadingState === 'loadingIdeas') {
      return <LoadingSpinner text="Generiere kreative Ideen..." />;
    }
    
    if (view === 'pinboard') {
      return (
          <div className="p-4 md:p-6">
              <h1 className="print-only text-center text-2xl font-bold mb-6">Meine Pinnwand</h1>
              <div className="flex justify-between items-center mb-6 non-printable">
                  <h2 className="text-2xl font-bold text-stone-800">Meine Pinnwand</h2>
                  <div className="flex items-center gap-2">
                      <button onClick={() => window.print()} className="flex items-center gap-2 bg-emerald-100 text-emerald-800 font-semibold py-2 px-4 rounded-md hover:bg-emerald-200 transition-colors">
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M5 4v3H4a2 2 0 00-2 2v3a2 2 0 002 2h1v3a2 2 0 002 2h6a2 2 0 002-2v-3h1a2 2 0 002-2V9a2 2 0 00-2-2h-1V4a2 2 0 00-2-2H7a2 2 0 00-2 2zm8 0H7v3h6V4zm0 8H7v4h6v-4z" clipRule="evenodd" /></svg>
                          Drucken / Exportieren
                      </button>
                      <button onClick={() => handleBack('form')} className="flex items-center gap-2 text-emerald-700 font-semibold hover:underline">
                          Zurück zum Generator
                      </button>
                  </div>
              </div>
              {pinnedIdeas.length > 0 ? (
                  <div className="pinboard-print-grid grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                      {pinnedIdeas.map(idea => (
                          <div key={idea.titel} className="bg-white p-6 rounded-lg shadow-md flex flex-col pin-card-print">
                              <h3 className="text-xl font-bold text-emerald-800">{idea.titel}</h3>
                              <p className="text-stone-600 mt-2 flex-grow">{idea.beschreibung}</p>
                              <button onClick={() => handleUnpinIdea(idea.titel)} className="mt-4 bg-red-100 text-red-800 font-semibold py-2 px-4 rounded-md hover:bg-red-200 transition-colors self-start non-printable">
                                  Entfernen
                              </button>
                          </div>
                      ))}
                  </div>
              ) : (
                  <div className="text-center py-16 non-printable">
                      <svg xmlns="http://www.w3.org/2000/svg" className="mx-auto h-12 w-12 text-stone-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 13v-1m4 1v-3m4 3V8M8 21l4-4 4 4M3 4h18M4 4h16v12a2 2 0 01-2 2H6a2 2 0 01-2-2V4z" /></svg>
                      <h3 className="mt-2 text-xl font-medium text-stone-900">Deine Pinnwand ist leer</h3>
                      <p className="mt-1 text-stone-500">Klicke auf das Pinn-Symbol bei einer Idee, um sie hier zu speichern.</p>
                      <button onClick={() => handleBack('form')} className="mt-6 bg-emerald-600 text-white font-bold py-2 px-4 rounded-lg hover:bg-emerald-700 transition-colors">
                          Ideen generieren
                      </button>
                  </div>
              )}
          </div>
      );
    }
    
    if (view === 'form') {
        return (
            <form onSubmit={handleGenerateIdeas} className="space-y-8 p-4 md:p-6">
                {/* Form Sections */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    {/* Altersgruppe */}
                    <fieldset className="p-4 border rounded-lg bg-white">
                        <legend className="text-lg font-semibold text-stone-700 px-2">Altersgruppe</legend>
                        <div className="flex gap-4 mt-2">
                        {(['Meute', 'Sippe'] as AgeGroup[]).map(group => (
                            <label key={group} className="flex items-center gap-2 p-3 border rounded-md cursor-pointer has-[:checked]:bg-emerald-50 has-[:checked]:border-emerald-500 flex-1 justify-center">
                                <input type="radio" name="ageGroup" value={group} checked={formData.ageGroup === group} onChange={handleFormChange} className="form-radio text-emerald-600 focus:ring-emerald-500"/>
                                <span className="font-medium">{group} {group === 'Meute' ? '(6-10 J.)' : '(10-14 J.)'}</span>
                            </label>
                        ))}
                        </div>
                    </fieldset>

                    {/* Anzahl Kinder */}
                     <ChildCountSlider value={formData.childCount} onChange={handleFormChange} />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    {/* Ort */}
                    <LocationPicker value={formData.location} onChange={handleLocationChange} />

                    {/* Jahreszeit */}
                    <SeasonPicker value={formData.season} onChange={handleSeasonChange} />
                </div>
                
                 {/* Schlagwort (Optional) */}
                <fieldset className="p-4 border rounded-lg bg-white">
                    <legend className="text-lg font-semibold text-stone-700 px-2">Schlagwort (Optional)</legend>
                    <div className="mt-2">
                        <input
                            type="text"
                            name="keyword"
                            id="keyword"
                            value={formData.keyword}
                            onChange={handleFormChange}
                            placeholder="z.B. Schnitzeljagd, Basteln, Kochen"
                            className="w-full p-3 border border-stone-300 rounded-md focus:ring-emerald-500 focus:border-emerald-500"
                            aria-label="Schlagwort für die Ideensuche"
                        />
                    </div>
                </fieldset>

                 {/* Vorbereitung */}
                <fieldset className="p-4 border rounded-lg bg-white">
                    <legend className="text-lg font-semibold text-stone-700 px-2">Vorbereitung möglich?</legend>
                    <div className="flex gap-4 mt-2">
                        <label className="flex items-center gap-2 p-3 border rounded-md cursor-pointer has-[:checked]:bg-emerald-50 has-[:checked]:border-emerald-500 flex-1 justify-center">
                            <input type="radio" name="preparation" value="true" checked={formData.preparation === true} onChange={handleFormChange} className="form-radio text-emerald-600"/>
                            <span className="font-medium">Ja</span>
                        </label>
                        <label className="flex items-center gap-2 p-3 border rounded-md cursor-pointer has-[:checked]:bg-red-50 has-[:checked]:border-red-500 flex-1 justify-center">
                            <input type="radio" name="preparation" value="false" checked={formData.preparation === false} onChange={handleFormChange} className="form-radio text-emerald-600"/>
                            <span className="font-medium">Nein</span>
                        </label>
                    </div>
                </fieldset>

                {error && <div className="text-red-600 bg-red-100 p-3 rounded-md">{error}</div>}

                <div className="sticky bottom-0 bg-stone-100/80 backdrop-blur-sm p-4 -mx-4 -mb-4 md:static md:bg-transparent md:p-0">
                    <button type="submit" className="w-full bg-emerald-600 text-white font-bold py-3 px-6 rounded-lg hover:bg-emerald-700 transition-colors shadow-lg text-lg flex items-center justify-center gap-2">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.75-1.002-2.399l-.548-.547z" /></svg>
                        Ideen generieren
                    </button>
                </div>
            </form>
        );
    }

    if (view === 'ideas') {
      return (
        <div className="p-4 md:p-6 space-y-6">
          <button onClick={() => handleBack('form')} className="flex items-center gap-2 text-emerald-700 font-semibold hover:underline">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M12.707 5.293a1 1 0 010 1.414L9.414 11H17a1 1 0 110 2H9.414l3.293 3.293a1 1 0 01-1.414 1.414l-5-5a1 1 0 010-1.414l5-5a1 1 0 011.414 0z" clipRule="evenodd" /></svg>
            Neue Suche
          </button>
          <h2 className="text-2xl font-bold text-stone-800">5 Ideen für deine Gruppenstunde</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {ideas.map((idea, index) => {
              const isPinned = pinnedIdeas.some(p => p.titel === idea.titel);
              return (
              <div key={index} className="bg-white p-6 rounded-lg shadow-md flex flex-col">
                <h3 className="text-xl font-bold text-emerald-800">{idea.titel}</h3>
                <p className="text-stone-600 mt-2 flex-grow">{idea.beschreibung}</p>
                <div className="flex items-center justify-between mt-4">
                  <button onClick={() => handleElaborateIdea(idea)} disabled={loadingState === 'loadingDetails' && selectedIdea?.titel === idea.titel} className="bg-emerald-100 text-emerald-800 font-semibold py-2 px-4 rounded-md hover:bg-emerald-200 transition-colors self-start disabled:opacity-50 flex items-center justify-center">
                    {loadingState === 'loadingDetails' && selectedIdea?.titel === idea.titel ? <LoadingSpinner text=''/> : 'Ausarbeiten'}
                  </button>
                  <button onClick={() => handlePinIdea(idea)} disabled={isPinned} title={isPinned ? "Gemerkt" : "Auf Pinnwand merken"} className="p-2 rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-70 text-stone-500 hover:bg-emerald-100 hover:text-emerald-700">
                    {isPinned ? 
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-emerald-600" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C11.45 2 11 2.45 11 3V17.5L6.5 22L12 17.5L17.5 22L12 17.5V3C12 2.45 11.55 2 11 2Z" /></svg>
                        :
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 17.5V3.75"/><path d="M5.12 6.34a7.5 7.5 0 1 0 13.76 0"/><path d="M12 21a1.5 1.5 0 0 0 0-3 1.5 1.5 0 0 0 0 3Z"/></svg>
                    }
                  </button>
                </div>
              </div>
            )})}
          </div>
          {sources.length > 0 && (
            <div className="mt-8 pt-4 border-t">
                <h4 className="font-semibold text-stone-600">Quellen:</h4>
                <ul className="list-disc list-inside mt-2 space-y-1">
                    {sources.map((source, idx) => {
                        const uri = source.web?.uri || source.maps?.uri;
                        const title = source.web?.title || source.maps?.title || uri;
                        if (!uri) return null;
                        return (
                            <li key={idx} className="text-sm">
                                <a href={uri} target="_blank" rel="noopener noreferrer" className="text-emerald-600 hover:underline">
                                    {title}
                                </a>
                            </li>
                        )
                    })}
                </ul>
            </div>
          )}
        </div>
      );
    }

     if (view === 'details') {
      return (
        <div className="p-4 md:p-6">
          <button onClick={() => handleBack('ideas')} className="flex items-center gap-2 text-emerald-700 font-semibold hover:underline mb-4">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M12.707 5.293a1 1 0 010 1.414L9.414 11H17a1 1 0 110 2H9.414l3.293 3.293a1 1 0 01-1.414 1.414l-5-5a1 1 0 010-1.414l5-5a1 1 0 011.414 0z" clipRule="evenodd" /></svg>
            Zurück zur Ideen-Übersicht
          </button>
          <div className="bg-white p-6 md:p-8 rounded-lg shadow-lg">
            <h2 className="text-3xl font-bold text-emerald-800 mb-2">{selectedIdea?.titel}</h2>
            <p className="text-stone-600 italic mb-6">{selectedIdea?.beschreibung}</p>
            <div className="prose prose-emerald max-w-none text-stone-800 whitespace-pre-wrap">
              {detailedIdea.split('\n').map((line, index) => {
                  if (line.startsWith('**') && line.endsWith('**')) {
                    // FIX: Replaced `replaceAll` with `replace` and a global regex for broader compatibility.
                    return <h3 key={index} className="font-bold text-xl mt-4 mb-2 text-stone-700">{line.replace(/\*\*/g, '')}</h3>
                  }
                  if (line.startsWith('- ')) {
                    return <li key={index} className="ml-4 list-disc">{line.substring(2)}</li>
                  }
                  return <p key={index}>{line}</p>
              })}
            </div>
          </div>
        </div>
      );
    }

    return null;
  };

  return (
    <div className="min-h-screen bg-stone-100 text-stone-900">
      <Header onShowPinboard={() => setView('pinboard')} pinCount={pinnedIdeas.length} />
      <main className="max-w-7xl mx-auto py-6 sm:px-6 lg:px-8">
        <div className={`bg-stone-50 rounded-xl shadow-sm min-h-[60vh] ${view !== 'pinboard' ? 'non-printable' : 'printable-container'}`}>
          {renderContent()}
        </div>
      </main>
      <footer className="text-center py-6 text-sm text-stone-500 non-printable">
        <p>Powered by Google Gemini. © {new Date().getFullYear()} Pfadfinder-Ideen-Generator.</p>
      </footer>
    </div>
  );
};

export default App;