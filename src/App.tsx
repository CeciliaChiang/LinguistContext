import { useState, useEffect, useRef } from 'react';
import { Search, Book, GraduationCap, Languages, ChevronRight, Plus, Trash2, Mic, Volume2, CheckCircle2, AlertCircle, Sparkles, X, Info } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import Markdown from 'react-markdown';
import { Language, Scene, VocabularyItem, SentenceItem, DifficultyLevel } from './types';
import { generateScenes, analyzeSentence, getWordDetails, translateText } from './services/geminiService';

const LANGUAGES: Language[] = ['English', 'German', 'Latin', 'Chinese'];
const LEVELS: DifficultyLevel[] = ['EASY', 'MEDIUM', 'HARD'];

export default function App() {
  const [activeTab, setActiveTab] = useState<'search' | 'notebook' | 'learning'>('search');
  const [targetLang, setTargetLang] = useState<Language>('English');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('EASY');
  const [searchQuery, setSearchQuery] = useState('');
  const [queryTranslations, setQueryTranslations] = useState<Record<string, string> | null>(null);
  const [isTranslatingQuery, setIsTranslatingQuery] = useState(false);
  const [scenes, setScenes] = useState<Scene[]>([]);
  const [sceneTranslations, setSceneTranslations] = useState<Record<number, { title?: string, description?: string }>>({});
  const [coreSentenceTranslations, setCoreSentenceTranslations] = useState<Record<number, string>>({});
  const [dialogueTranslations, setDialogueTranslations] = useState<Record<number, string>>({});
  const [isSearching, setIsSearching] = useState(false);
  const [notebook, setNotebook] = useState<{ vocab: VocabularyItem[], sentences: SentenceItem[] }>({ vocab: [], sentences: [] });
  const [selectedScene, setSelectedScene] = useState<Scene | null>(null);
  const [practiceSentence, setPracticeSentence] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<any>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [selectedWord, setSelectedWord] = useState<VocabularyItem | null>(null);
  const [isFetchingWord, setIsFetchingWord] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [transcript, setTranscript] = useState('');

  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    fetchNotebook();
    if ('webkitSpeechRecognition' in window) {
      const SpeechRecognition = (window as any).webkitSpeechRecognition;
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = false;
      recognitionRef.current.interimResults = false;
      
      recognitionRef.current.onresult = (event: any) => {
        const text = event.results[0][0].transcript;
        setTranscript(text);
        setIsRecording(false);
      };

      recognitionRef.current.onerror = () => {
        setIsRecording(false);
      };
    }
  }, []);

  const fetchNotebook = async () => {
    const [vocabRes, sentenceRes] = await Promise.all([
      fetch('/api/vocabulary'),
      fetch('/api/sentences')
    ]);
    const vocab = await vocabRes.json();
    const sentences = await sentenceRes.json();
    setNotebook({ vocab, sentences });
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setIsSearching(true);
    setQueryTranslations(null);
    setSceneTranslations({});
    setCoreSentenceTranslations({});
    setDialogueTranslations({});
    try {
      const results = await generateScenes(searchQuery, targetLang, difficulty);
      setScenes(results);
      setSelectedScene(null);
    } catch (error) {
      console.error(error);
    } finally {
      setIsSearching(false);
    }
  };

  const handleTranslateQuery = async () => {
    if (!searchQuery.trim()) return;
    setIsTranslatingQuery(true);
    try {
      const otherLangs = LANGUAGES.filter(l => l !== 'English'); // Default to translating to non-English
      const results = await translateText(searchQuery, otherLangs);
      setQueryTranslations(results);
    } catch (error) {
      console.error(error);
    } finally {
      setIsTranslatingQuery(false);
    }
  };

  const handleTranslateScene = async (idx: number, type: 'title' | 'description', text: string) => {
    try {
      const results = await translateText(text, ['Chinese']); // Default translate to Chinese for quick view
      setSceneTranslations(prev => ({
        ...prev,
        [idx]: {
          ...prev[idx],
          [type]: results['Chinese']
        }
      }));
    } catch (error) {
      console.error(error);
    }
  };

  const handleTranslateCoreSentence = async (idx: number, text: string) => {
    try {
      const results = await translateText(text, ['Chinese']);
      setCoreSentenceTranslations(prev => ({
        ...prev,
        [idx]: results['Chinese']
      }));
    } catch (error) {
      console.error(error);
    }
  };

  const handleTranslateDialogue = async (idx: number, text: string) => {
    try {
      const results = await translateText(text, ['Chinese']);
      setDialogueTranslations(prev => ({
        ...prev,
        [idx]: results['Chinese']
      }));
    } catch (error) {
      console.error(error);
    }
  };

  const handleWordClick = async (word: string) => {
    setIsFetchingWord(true);
    try {
      const details = await getWordDetails(word, targetLang);
      setSelectedWord({ word, ...details, mastery: 0 });
    } catch (error) {
      console.error(error);
    } finally {
      setIsFetchingWord(false);
    }
  };

  const saveWord = async (item: VocabularyItem) => {
    await fetch('/api/vocabulary', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(item)
    });
    fetchNotebook();
    setSelectedWord(null);
  };

  const addToSentences = async (sentence: string, context?: string) => {
    await fetch('/api/sentences', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ original: sentence, context })
    });
    fetchNotebook();
  };

  const deleteVocab = async (id: number) => {
    await fetch(`/api/vocabulary/${id}`, { method: 'DELETE' });
    fetchNotebook();
  };

  const handleAnalyze = async (sentence: string) => {
    setIsAnalyzing(true);
    try {
      const result = await analyzeSentence(sentence, targetLang);
      setAnalysis(result);
    } catch (error) {
      console.error(error);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const toggleRecording = () => {
    if (isRecording) {
      recognitionRef.current?.stop();
      setIsRecording(false);
    } else {
      setTranscript('');
      recognitionRef.current?.start();
      setIsRecording(true);
    }
  };

  const speak = (text: string, lang?: Language) => {
    const utterance = new SpeechSynthesisUtterance(text);
    const l = lang || targetLang;
    utterance.lang = l === 'German' ? 'de-DE' : l === 'Chinese' ? 'zh-CN' : l === 'Latin' ? 'it-IT' : 'en-US';
    window.speechSynthesis.speak(utterance);
  };

  return (
    <div className="min-h-screen bg-[#F5F5F0] text-[#141414] font-sans relative overflow-hidden">
      {/* Dynamic Background Blobs */}
      <div className="fixed inset-0 -z-10 overflow-hidden pointer-events-none">
        <motion.div
          animate={{
            x: [0, 100, 0],
            y: [0, 50, 0],
            scale: [1, 1.2, 1],
          }}
          transition={{
            duration: 20,
            repeat: Infinity,
            ease: "linear"
          }}
          className="absolute -top-24 -left-24 w-96 h-96 bg-[#AAF0D1]/30 rounded-full blur-3xl"
        />
        <motion.div
          animate={{
            x: [0, -50, 0],
            y: [0, 100, 0],
            scale: [1, 1.1, 1],
          }}
          transition={{
            duration: 25,
            repeat: Infinity,
            ease: "linear"
          }}
          className="absolute top-1/2 -right-24 w-80 h-80 bg-blue-200/20 rounded-full blur-3xl"
        />
        <motion.div
          animate={{
            x: [0, 50, 0],
            y: [0, -100, 0],
            scale: [1, 1.3, 1],
          }}
          transition={{
            duration: 30,
            repeat: Infinity,
            ease: "linear"
          }}
          className="absolute bottom-0 left-1/4 w-72 h-72 bg-emerald-100/20 rounded-full blur-3xl"
        />
      </div>

      {/* Navigation */}
      <nav className="fixed top-0 left-0 right-0 bg-white/60 backdrop-blur-xl border-b border-black/5 z-50">
        <div className="max-w-5xl mx-auto px-6 h-16 flex items-center justify-between">
          <motion.div 
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            className="flex items-center gap-2 group cursor-pointer"
          >
            <motion.div 
              whileHover={{ rotate: 15, scale: 1.1 }}
              className="w-8 h-8 bg-[#AAF0D1] rounded-lg flex items-center justify-center shadow-sm"
            >
              <Languages className="text-black w-5 h-5" />
            </motion.div>
            <span className="font-bold text-lg tracking-tight group-hover:text-[#88d8b8] transition-colors">LinguistContext</span>
          </motion.div>
          
          <div className="flex bg-black/5 p-1 rounded-full">
            {[
              { id: 'search', icon: Search, label: 'Search' },
              { id: 'notebook', icon: Book, label: 'Notebook' },
              { id: 'learning', icon: GraduationCap, label: 'Learning' }
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center gap-2 px-4 py-1.5 rounded-full text-sm font-medium transition-all ${
                  activeTab === tab.id ? 'bg-white shadow-sm text-black' : 'text-black/50 hover:text-black'
                }`}
              >
                <tab.icon className="w-4 h-4" />
                {tab.label}
              </button>
            ))}
          </div>

          <select 
            value={targetLang}
            onChange={(e) => setTargetLang(e.target.value as Language)}
            className="bg-transparent border-none text-sm font-medium focus:ring-0 cursor-pointer"
          >
            {LANGUAGES.map(lang => (
              <option key={lang} value={lang}>{lang}</option>
            ))}
          </select>
        </div>
      </nav>

      <main className="max-w-5xl mx-auto px-6 pt-24 pb-12">
        <AnimatePresence mode="wait">
          {activeTab === 'search' && (
            <motion.div
              key="search"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-8"
            >
              <div className="text-center space-y-12 py-12">
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.5 }}
                  className="space-y-4"
                >
                  <h1 className="text-5xl md:text-6xl font-bold tracking-tight">
                    What would you like to explore?
                  </h1>
                  <p className="text-xl text-black/50 max-w-2xl mx-auto">
                    Enter a word, phrase, or topic to generate immersive learning contexts.
                  </p>
                </motion.div>
                <div className="max-w-3xl mx-auto space-y-8">
                  <form onSubmit={handleSearch} className="relative group">
                    <div className="absolute inset-0 bg-black/5 rounded-[2rem] blur-xl group-focus-within:bg-[#AAF0D1]/20 transition-all" />
                    <div className="relative flex items-center bg-white border-4 border-black/5 rounded-2xl shadow-2xl overflow-hidden focus-within:border-[#AAF0D1] transition-all">
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="e.g. Education, Climate Change, Coffee Shop..."
                        className="w-full h-16 pl-8 pr-32 bg-transparent border-none outline-none text-lg font-medium"
                      />
                      <button 
                        disabled={isSearching}
                        className="absolute right-2 top-2 bottom-2 px-8 bg-black text-white rounded-xl font-bold hover:bg-black/80 disabled:opacity-50 transition-all active:scale-95"
                      >
                        {isSearching ? '...' : 'Explore'}
                      </button>
                    </div>
                  </form>

                  <div className="flex flex-col items-center gap-8">
                    <div className="flex flex-col items-center gap-3">
                      <button 
                        onClick={handleTranslateQuery}
                        disabled={isTranslatingQuery || !searchQuery}
                        className="text-[10px] font-bold uppercase tracking-[0.3em] text-black/30 hover:text-black flex items-center gap-1 transition-colors disabled:opacity-50"
                      >
                        {isTranslatingQuery ? 'Translating...' : 'Translate'} <ChevronRight className="w-3 h-3" />
                      </button>
                      {queryTranslations && (
                        <div className="flex gap-8 animate-in fade-in slide-in-from-top-2">
                          {Object.entries(queryTranslations).map(([lang, trans]) => (
                            <div key={lang} className="flex flex-col items-center">
                              <span className="text-[9px] font-bold text-black/20 uppercase tracking-tighter mb-1">{lang}</span>
                              <div className="flex items-center gap-2">
                                <span className="text-sm font-bold">{trans}</span>
                                <button onClick={() => speak(trans, lang as Language)} className="p-1 hover:bg-black/5 rounded text-black/40"><Volume2 className="w-3 h-3" /></button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="flex bg-white/50 backdrop-blur p-1.5 rounded-2xl border border-black/5 shadow-sm">
                      {LEVELS.map((level) => (
                        <button
                          key={level}
                          onClick={() => setDifficulty(level)}
                          className={`px-10 py-4 rounded-xl text-xs font-black uppercase tracking-widest transition-all ${
                            difficulty === level 
                              ? 'bg-black text-white shadow-xl scale-105' 
                              : 'text-black/30 hover:text-black hover:bg-black/5'
                          }`}
                        >
                          {level}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {scenes.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {scenes.map((scene, idx) => (
                    <motion.div
                      key={idx}
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ delay: idx * 0.1 }}
                      className={`p-6 bg-white rounded-3xl border border-black/5 relative group hover:shadow-xl hover:-translate-y-1 transition-all ${
                        selectedScene === scene ? 'ring-2 ring-black' : ''
                      }`}
                    >
                      <div className="absolute top-4 right-4 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button 
                          onClick={(e) => { e.stopPropagation(); speak(scene.title); }}
                          className="p-1.5 hover:bg-black/5 rounded-lg"
                        >
                          <Volume2 className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="space-y-4" onClick={() => setSelectedScene(scene)}>
                        <div className="space-y-1">
                          <button 
                            onClick={(e) => { e.stopPropagation(); handleTranslateScene(idx, 'title', scene.title); }}
                            className="text-[10px] font-bold uppercase tracking-widest text-black/20 hover:text-black transition-colors"
                          >
                            Translate
                          </button>
                          <h3 className="font-bold text-lg leading-tight">
                            {sceneTranslations[idx]?.title || scene.title}
                          </h3>
                        </div>

                        <div className="space-y-1">
                          <button 
                            onClick={(e) => { e.stopPropagation(); handleTranslateScene(idx, 'description', scene.description); }}
                            className="text-[10px] font-bold uppercase tracking-widest text-black/20 hover:text-black transition-colors"
                          >
                            Translate
                          </button>
                          <p className="text-sm text-black/60 line-clamp-3">
                            {sceneTranslations[idx]?.description || scene.description}
                          </p>
                        </div>

                        <div className="pt-2 flex items-center text-xs font-bold uppercase tracking-wider text-black/40">
                          View Context <ChevronRight className="w-3 h-3 ml-1" />
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </div>
              )}

              {selectedScene && (
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-white rounded-[2rem] border border-black/5 p-8 space-y-8"
                >
                  <div className="flex justify-between items-start">
                    <div>
                      <h2 className="text-3xl font-bold mb-2">{selectedScene.title}</h2>
                      <p className="text-black/60 max-w-2xl">{selectedScene.description}</p>
                    </div>
                    <button 
                      onClick={() => setSelectedScene(null)}
                      className="text-black/40 hover:text-black"
                    >
                      <X className="w-6 h-6" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
                    <div className="space-y-6">
                      <section>
                        <h4 className="text-xs font-bold uppercase tracking-widest text-black/40 mb-4">Core Sentences</h4>
                        <div className="space-y-3">
                          {selectedScene.coreSentences.map((s, i) => (
                            <div key={i} className="group flex flex-col p-4 bg-black/5 rounded-2xl hover:bg-black/10 transition-colors">
                              <div className="flex items-center justify-between">
                                <p className="font-medium">{s}</p>
                                <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                  <button onClick={() => handleTranslateCoreSentence(i, s)} className="text-[10px] font-bold uppercase tracking-widest text-black/40 hover:text-black">Translate</button>
                                  <button onClick={() => speak(s)} className="p-2 hover:bg-white rounded-lg"><Volume2 className="w-4 h-4" /></button>
                                  <button onClick={() => { setPracticeSentence(s); setActiveTab('learning'); }} className="p-2 hover:bg-white rounded-lg"><GraduationCap className="w-4 h-4" /></button>
                                  <button onClick={() => addToSentences(s, selectedScene.title)} className="p-2 hover:bg-white rounded-lg"><Plus className="w-4 h-4" /></button>
                                </div>
                              </div>
                              {coreSentenceTranslations[i] && (
                                <p className="mt-2 text-sm text-black/50 font-medium animate-in fade-in slide-in-from-top-1">{coreSentenceTranslations[i]}</p>
                              )}
                            </div>
                          ))}
                        </div>
                      </section>

                      <section>
                        <h4 className="text-xs font-bold uppercase tracking-widest text-black/40 mb-4">Dialogue</h4>
                        <div className="space-y-4 border-l-2 border-black/5 pl-6">
                          {selectedScene.dialogue.map((d, i) => (
                            <div key={i} className="space-y-1 group relative">
                              <div className="flex items-center justify-between">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-black/40">{d.speaker}</span>
                                <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                  <button onClick={() => handleTranslateDialogue(i, d.text)} className="text-[10px] font-bold uppercase tracking-widest text-black/40 hover:text-black">Translate</button>
                                  <button onClick={() => speak(d.text)} className="p-1 hover:bg-black/5 rounded"><Volume2 className="w-3 h-3" /></button>
                                </div>
                              </div>
                              <p className="text-lg leading-relaxed">
                                {d.text.split(' ').map((word, wi) => (
                                  <span 
                                    key={wi} 
                                    onClick={() => handleWordClick(word.replace(/[.,!?]/g, ''))}
                                    className="hover:bg-black/5 cursor-pointer rounded px-0.5 transition-colors"
                                  >
                                    {word}{' '}
                                  </span>
                                ))}
                              </p>
                              {dialogueTranslations[i] && (
                                <p className="text-sm text-black/50 font-medium animate-in fade-in slide-in-from-top-1">{dialogueTranslations[i]}</p>
                              )}
                            </div>
                          ))}
                        </div>
                      </section>
                    </div>

                    <div className="space-y-6">
                      <section>
                        <h4 className="text-xs font-bold uppercase tracking-widest text-black/40 mb-4">Extensions & Vocabulary</h4>
                        <div className="flex flex-wrap gap-2">
                          {selectedScene.extensions.map((e, i) => (
                            <button 
                              key={i}
                              onClick={() => handleWordClick(e)}
                              className="px-4 py-2 bg-white border border-black/10 rounded-full text-sm font-medium hover:bg-black hover:text-white transition-all"
                            >
                              {e}
                            </button>
                          ))}
                        </div>
                      </section>
                    </div>
                  </div>
                </motion.div>
              )}
            </motion.div>
          )}

          {activeTab === 'notebook' && (
            <motion.div
              key="notebook"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="grid grid-cols-1 lg:grid-cols-3 gap-8"
            >
              <div className="lg:col-span-2 space-y-6">
                <div className="flex items-center justify-between">
                  <h2 className="text-2xl font-bold">Vocabulary</h2>
                  <span className="text-sm text-black/40">{notebook.vocab.length} items</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {notebook.vocab.map((item) => (
                    <div key={item.id} className="p-5 bg-white rounded-2xl border border-black/5 space-y-3 group">
                      <div className="flex justify-between items-start">
                        <h3 className="font-bold text-lg">{item.word}</h3>
                        <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-all">
                          <button onClick={() => speak(item.word)} className="p-1.5 hover:bg-black/5 rounded-lg"><Volume2 className="w-4 h-4" /></button>
                          <button onClick={() => deleteVocab(item.id!)} className="p-1.5 hover:bg-black/5 rounded-lg text-red-500"><Trash2 className="w-4 h-4" /></button>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <span className="px-2 py-0.5 bg-black/5 rounded text-[10px] font-bold uppercase">{item.pos}</span>
                      </div>
                      <p className="text-sm text-black/60 italic">"{item.examples[0]}"</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <h2 className="text-2xl font-bold">Sentences</h2>
                  <span className="text-sm text-black/40">{notebook.sentences.length} items</span>
                </div>
                <div className="space-y-4">
                  {notebook.sentences.map((item) => (
                    <div key={item.id} className="p-4 bg-white rounded-2xl border border-black/5 space-y-2 group">
                      <div className="flex justify-between items-start gap-2">
                        <p className="font-medium text-sm">{item.original}</p>
                        <button onClick={() => speak(item.original)} className="p-1 hover:bg-black/5 rounded opacity-0 group-hover:opacity-100 transition-all"><Volume2 className="w-3 h-3" /></button>
                      </div>
                      {item.context && <span className="text-[10px] font-bold uppercase text-black/30">{item.context}</span>}
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === 'learning' && (
            <motion.div
              key="learning"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              className="max-w-3xl mx-auto space-y-8"
            >
              <div className="bg-white rounded-[2rem] border border-black/5 p-8 space-y-8">
                <div className="text-center space-y-4">
                  <div className="w-16 h-16 bg-black/5 rounded-full flex items-center justify-center mx-auto">
                    <GraduationCap className="w-8 h-8" />
                  </div>
                  <h2 className="text-3xl font-bold">Practice & Refine</h2>
                  <p className="text-black/60">Enter a sentence to receive AI-powered corrections and natural enhancements.</p>
                </div>

                <div className="space-y-4">
                  <div className="relative">
                    <textarea
                      value={practiceSentence || ''}
                      onChange={(e) => setPracticeSentence(e.target.value)}
                      placeholder="Type a sentence to practice..."
                      className="w-full h-32 p-6 bg-black/5 border-none rounded-2xl resize-none focus:ring-2 focus:ring-black/5 outline-none font-medium text-lg"
                    />
                    {transcript && (
                      <div className="absolute bottom-4 left-6 right-6 p-2 bg-white/80 backdrop-blur rounded-lg border border-black/5 text-sm flex items-center gap-2">
                        <Mic className="w-3 h-3 text-red-500" />
                        <span className="text-black/60">Transcript:</span>
                        <span className="font-medium">{transcript}</span>
                        <button onClick={() => { setPracticeSentence(transcript); setTranscript(''); }} className="ml-auto text-xs font-bold uppercase text-black/40 hover:text-black">Use</button>
                      </div>
                    )}
                  </div>
                  <div className="flex gap-3">
                    <button 
                      onClick={() => handleAnalyze(practiceSentence || '')}
                      disabled={isAnalyzing || !practiceSentence}
                      className="flex-1 h-12 bg-black text-white rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-black/80 disabled:opacity-50 transition-all"
                    >
                      {isAnalyzing ? <Sparkles className="w-5 h-5 animate-pulse" /> : <Sparkles className="w-5 h-5" />}
                      Analyze Expression
                    </button>
                    <button 
                      onClick={toggleRecording}
                      className={`w-12 h-12 rounded-xl flex items-center justify-center transition-all ${
                        isRecording ? 'bg-red-500 text-white animate-pulse' : 'bg-black/5 hover:bg-black/10'
                      }`}
                    >
                      <Mic className="w-5 h-5" />
                    </button>
                  </div>
                </div>

                {analysis && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="space-y-6 pt-8 border-t border-black/5"
                  >
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="p-6 bg-red-50 rounded-2xl space-y-3">
                        <div className="flex items-center gap-2 text-red-600 font-bold text-sm uppercase tracking-wider">
                          <AlertCircle className="w-4 h-4" /> Correction
                        </div>
                        <p className="font-medium text-lg">{analysis.corrected}</p>
                        <button onClick={() => speak(analysis.corrected)} className="text-red-400 hover:text-red-600"><Volume2 className="w-4 h-4" /></button>
                      </div>
                      <div className="p-6 bg-emerald-50 rounded-2xl space-y-3">
                        <div className="flex items-center gap-2 text-emerald-600 font-bold text-sm uppercase tracking-wider">
                          <CheckCircle2 className="w-4 h-4" /> Enhanced
                        </div>
                        <p className="font-medium text-lg">{analysis.enhanced}</p>
                        <button onClick={() => speak(analysis.enhanced)} className="text-emerald-400 hover:text-emerald-600"><Volume2 className="w-4 h-4" /></button>
                      </div>
                    </div>
                    <div className="p-6 bg-black/5 rounded-2xl space-y-2">
                      <h4 className="font-bold text-sm uppercase tracking-wider text-black/40">Explanation</h4>
                      <div className="markdown-body text-black/70 leading-relaxed">
                        <Markdown>{analysis.explanation}</Markdown>
                      </div>
                    </div>
                  </motion.div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Word Detail Modal */}
      <AnimatePresence>
        {(selectedWord || isFetchingWord) && (
          <div className="fixed inset-0 bg-black/20 backdrop-blur-sm z-[60] flex items-center justify-center p-6">
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="bg-white w-full max-w-lg rounded-[2.5rem] shadow-2xl overflow-hidden"
            >
              {isFetchingWord ? (
                <div className="p-12 flex flex-col items-center justify-center space-y-4">
                  <div className="w-12 h-12 border-4 border-black/5 border-t-black rounded-full animate-spin" />
                  <p className="font-bold text-black/40 uppercase tracking-widest text-xs">Fetching Details...</p>
                </div>
              ) : selectedWord && (
                <div className="p-8 space-y-8">
                  <div className="flex justify-between items-start">
                    <div className="space-y-1">
                      <div className="flex items-center gap-3">
                        <h2 className="text-4xl font-bold">{selectedWord.word}</h2>
                        <button onClick={() => speak(selectedWord.word)} className="p-2 hover:bg-black/5 rounded-full"><Volume2 className="w-6 h-6" /></button>
                      </div>
                      <span className="text-xs font-bold uppercase tracking-widest text-black/40">{selectedWord.pos}</span>
                    </div>
                    <button onClick={() => setSelectedWord(null)} className="p-2 hover:bg-black/5 rounded-full"><X className="w-6 h-6" /></button>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    {Object.entries(selectedWord.translations).map(([lang, trans]) => (
                      <div key={lang} className="p-3 bg-black/5 rounded-xl">
                        <span className="text-[10px] font-bold uppercase text-black/30">{lang}</span>
                        <p className="font-bold">{trans as string}</p>
                      </div>
                    ))}
                  </div>

                  {selectedWord.etymology && (
                    <div className="space-y-2">
                      <h4 className="text-xs font-bold uppercase tracking-widest text-black/40">Etymology</h4>
                      <p className="text-sm text-black/70 leading-relaxed">{selectedWord.etymology}</p>
                    </div>
                  )}

                  <div className="space-y-4">
                    <h4 className="text-xs font-bold uppercase tracking-widest text-black/40">Examples</h4>
                    <div className="space-y-2">
                      {selectedWord.examples.map((ex, i) => (
                        <p key={i} className="text-sm italic text-black/60">"{ex}"</p>
                      ))}
                    </div>
                  </div>

                  <button 
                    onClick={() => saveWord(selectedWord)}
                    className="w-full h-14 bg-black text-white rounded-2xl font-bold hover:bg-black/80 transition-all flex items-center justify-center gap-2"
                  >
                    <Plus className="w-5 h-5" /> Add to Notebook
                  </button>
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
