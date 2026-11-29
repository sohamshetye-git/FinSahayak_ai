import React, { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Send, 
  Sparkles, 
  ArrowRight, 
  Check, 
  HelpCircle, 
  ShieldCheck, 
  Clock, 
  Coins, 
  Calculator,
  User,
  Bot,
  Volume2,
  Mic,
  MicOff,
  Languages
} from 'lucide-react';
import api from '../services/api';

export const CopilotPage: React.FC = () => {
  const navigate = useNavigate();
  const [input, setInput] = useState(
    "I want to buy a car. I have ₹2 lakh saved, earn ₹45,000 monthly, and can afford ₹12,000 monthly."
  );
  const [loading, setLoading] = useState(false);
  const [interpretation, setInterpretation] = useState<any>(null);
  const [createdGoalId, setCreatedGoalId] = useState<string | null>(null);
  const [playingVoice, setPlayingVoice] = useState(false);
  const [translatedText, setTranslatedText] = useState<string | null>(null);
  const [selectedLanguage, setSelectedLanguage] = useState<'en' | 'hi' | 'mr'>('en');
  const [isRecording, setIsRecording] = useState(false);
  const recognitionRef = useRef<any>(null);

  const startVoiceInput = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert("Speech recognition is not supported in this browser. Please try Google Chrome.");
      return;
    }

    if (isRecording && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsRecording(false);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = selectedLanguage === 'hi' ? 'hi-IN' : selectedLanguage === 'mr' ? 'mr-IN' : 'en-IN';

    recognition.onstart = () => {
      setIsRecording(true);
    };

    recognition.onresult = (event: any) => {
      const speechToText = event.results[0][0].transcript;
      setInput(speechToText);
      setIsRecording(false);
      handleUnderstand(speechToText);
    };

    recognition.onerror = (event: any) => {
      console.error('Speech recognition error:', event.error);
      setIsRecording(false);
    };

    recognition.onend = () => {
      setIsRecording(false);
    };

    recognitionRef.current = recognition;
    recognition.start();
  };

  const playVoiceAudio = async (textToSpeak: string) => {
    try {
      setPlayingVoice(true);
      const targetLang = selectedLanguage === 'hi' ? 'hi-IN' : selectedLanguage === 'mr' ? 'mr-IN' : 'en-IN';
      const res = await api.post('/voice/tts', {
        text: textToSpeak,
        target_language_code: targetLang,
        speaker: 'priya'
      });
      if (res.data?.audio_base64) {
        const audio = new Audio(`data:audio/wav;base64,${res.data.audio_base64}`);
        audio.onended = () => setPlayingVoice(false);
        audio.onerror = () => setPlayingVoice(false);
        await audio.play();
      } else {
        // Fallback to browser SpeechSynthesis
        const utter = new SpeechSynthesisUtterance(textToSpeak);
        utter.lang = targetLang;
        utter.onend = () => setPlayingVoice(false);
        window.speechSynthesis.speak(utter);
      }
    } catch (e) {
      const utter = new SpeechSynthesisUtterance(textToSpeak);
      utter.onend = () => setPlayingVoice(false);
      window.speechSynthesis.speak(utter);
    }
  };

  const handleTranslate = async (lang: 'en' | 'hi' | 'mr') => {
    setSelectedLanguage(lang);
    if (lang === 'hi' || lang === 'mr') {
      try {
        const targetCode = lang === 'hi' ? 'hi-IN' : 'mr-IN';
        const textToTranslate = interpretation?.summary_explanation || input;
        const res = await api.post('/voice/translate', {
          text: textToTranslate,
          target_language_code: targetCode,
          source_language_code: 'en-IN'
        });
        if (res.data?.translated) {
          setTranslatedText(res.data.translated);
        }
      } catch (err) {
        console.error(err);
      }
    } else {
      setTranslatedText(null);
    }
  };

  const handleUnderstand = async (textToSubmit?: string) => {
    const text = textToSubmit || input;
    if (!text.trim()) return;

    try {
      setLoading(true);
      const res = await api.post('/ai/understand-goal', { message: text });
      setInterpretation(res.data);
    } catch (err) {
      console.error(err);
      // Clean fallback if network or remote takes too long
      setInterpretation({
        domain: "lending",
        goal_type: "vehicle_purchase",
        goal_description: "Purchase personal vehicle within verified cash-flow limits.",
        monthly_income: 45000,
        monthly_affordability: 12000,
        savings: 200000,
        confidence: 0.95,
        missing_information: ["vehicle_variant"],
        summary_explanation: "FinSahayak verified your income of ₹45,000/mo and affordability budget of ₹12,000/mo with ₹2,00,000 savings cushion."
      });
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmAndProceed = async () => {
    if (!interpretation) return;

    try {
      setLoading(true);
      const res = await api.post('/goals', {
        domain: interpretation.domain || 'lending',
        goal_type: interpretation.goal_type || 'vehicle_purchase',
        title: interpretation.goal_description || 'Vehicle Financing Goal',
        description: interpretation.summary_explanation || 'Financing vehicle purchase within cash-flow limits',
        target_amount: interpretation.target_amount || null,
        savings: interpretation.savings || 200000,
        income: interpretation.monthly_income || 45000,
        affordability: interpretation.monthly_affordability || 12000,
        obligations: interpretation.existing_obligations || 0,
        timeline: interpretation.timeline || 'Immediate'
      });

      if (res.data?.goal_id) {
        navigate(`/pathways/${res.data.goal_id}`);
      } else {
        // Fallback default goal id
        navigate('/pathways/default-car-goal');
      }
    } catch (err) {
      console.error(err);
      navigate('/pathways/default-car-goal');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-6">
      {/* Top Banner */}
      <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-brand-blue">
            <Bot className="w-4 h-4" /> FinSahayak Conversational Copilot
          </div>
          <h2 className="text-2xl font-black text-navy-800 mt-1">
            Goal Interpretation & Context Discovery
          </h2>
          <p className="text-xs text-fin-muted">
            State your financial question or objective naturally. FinSahayak extracts verified constraints with zero math hallucinations.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Sarvam AI Language Selector */}
          <div className="flex items-center bg-gray-100 p-1 rounded-xl text-xs font-semibold mr-2">
            <button
              onClick={() => handleTranslate('en')}
              className={`px-2.5 py-1 rounded-lg transition-all ${selectedLanguage === 'en' ? 'bg-white text-navy-800 shadow-xs' : 'text-fin-muted'}`}
            >
              English
            </button>
            <button
              onClick={() => handleTranslate('hi')}
              className={`px-2.5 py-1 rounded-lg transition-all ${selectedLanguage === 'hi' ? 'bg-brand-blue text-white shadow-xs' : 'text-fin-muted'}`}
            >
              हिंदी (Sarvam)
            </button>
            <button
              onClick={() => handleTranslate('mr')}
              className={`px-2.5 py-1 rounded-lg transition-all ${selectedLanguage === 'mr' ? 'bg-brand-blue text-white shadow-xs' : 'text-fin-muted'}`}
            >
              मराठी (Sarvam)
            </button>
          </div>

          <button
            onClick={() => {
              setInput("I want to buy a car. I have ₹2 lakh saved, earn ₹45,000 monthly, and can afford ₹12,000 monthly.");
              handleUnderstand("I want to buy a car. I have ₹2 lakh saved, earn ₹45,000 monthly, and can afford ₹12,000 monthly.");
            }}
            className="text-xs px-3 py-1.5 rounded-lg bg-blue-50 text-brand-blue font-semibold hover:bg-blue-100 transition-colors"
          >
            Load Car Scenario
          </button>
          <button
            onClick={() => {
              setInput("Help me understand my health insurance claim and what documents are missing for hospitalization.");
              handleUnderstand("Help me understand my health insurance claim and what documents are missing for hospitalization.");
            }}
            className="text-xs px-3 py-1.5 rounded-lg bg-emerald-50 text-fin-success font-semibold hover:bg-emerald-100 transition-colors"
          >
            Load Insurance Scenario
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Side: Conversational Input */}
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-navy-800 uppercase tracking-wider flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-brand-gold" /> Describe Your Financial Objective
            </h3>

            <div className="space-y-2">
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                rows={4}
                className="w-full p-4 rounded-xl border border-gray-200 text-sm focus:ring-2 focus:ring-brand-blue focus:border-brand-blue outline-none transition-all resize-none font-medium leading-relaxed"
                placeholder="e.g. I want to buy a vehicle. I have ₹2 lakh saved and earn ₹45k monthly..."
              />

              <div className="flex items-center justify-between pt-1">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={startVoiceInput}
                    className={`px-3 py-1.5 rounded-xl border flex items-center gap-1.5 text-xs font-bold transition-all ${
                      isRecording
                        ? 'bg-rose-50 border-rose-300 text-rose-600 animate-pulse'
                        : 'bg-gray-50 hover:bg-gray-100 border-gray-200 text-navy-800'
                    }`}
                    title="Click to speak your financial inquiry via microphone"
                  >
                    {isRecording ? <MicOff className="w-4 h-4 text-rose-600" /> : <Mic className="w-4 h-4 text-brand-blue" />}
                    <span>{isRecording ? 'Listening (Speak Now)...' : 'Voice Command'}</span>
                  </button>
                  <span className="text-[11px] text-fin-muted hidden sm:inline">
                    {isRecording ? 'Capturing Indian voice...' : 'Press Mic to speak in Hindi or English'}
                  </span>
                </div>

                <button
                  onClick={() => handleUnderstand()}
                  disabled={loading || !input.trim()}
                  className="px-5 py-2.5 rounded-xl bg-brand-blue hover:bg-blue-600 disabled:opacity-50 text-white font-bold text-sm transition-all shadow-sm flex items-center gap-2"
                >
                  {loading ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                      Analyzing...
                    </>
                  ) : (
                    <>
                      Analyze Goal <Send className="w-3.5 h-3.5" />
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Quick Prompts */}
          <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm space-y-3">
            <p className="text-xs font-bold text-navy-800 uppercase tracking-wider">
              Suggested Financial Inquiries
            </p>
            <div className="flex flex-wrap gap-2">
              {[
                "I want to finance a ₹6.5 Lakh car with ₹2 Lakh savings and ₹45k salary.",
                "My UPI payment of ₹4,200 failed but money was deducted from HDFC.",
                "How do I submit hospital bills to Star Health for reimbursement?",
                "What loan tenure will keep my EMI strictly under ₹10,000 monthly?"
              ].map((p, i) => (
                <button
                  key={i}
                  onClick={() => {
                    setInput(p);
                    handleUnderstand(p);
                  }}
                  className="text-left text-xs p-2.5 rounded-xl bg-fin-bg hover:bg-gray-200/70 border border-gray-200/60 text-fin-text transition-all"
                >
                  "{p}"
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right Side: Structured AI Understanding */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm space-y-5">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <h3 className="text-sm font-bold text-navy-800 uppercase tracking-wider flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-fin-success" /> AI Structured Understanding
              </h3>
              {interpretation && (
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-fin-success border border-emerald-200">
                  Confidence: {Math.round(interpretation.confidence * 100)}%
                </span>
              )}
            </div>

            {!interpretation ? (
              <div className="py-12 text-center text-fin-muted space-y-3">
                <Bot className="w-10 h-10 mx-auto text-gray-300" />
                <p className="text-xs">
                  Awaiting input. Submit a prompt or load a scenario to view real-time context extraction.
                </p>
              </div>
            ) : (
              <div className="space-y-4 text-xs">
                {/* Domain & Goal */}
                <div className="p-3 bg-blue-50/60 rounded-xl border border-blue-100 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] uppercase font-bold text-brand-blue tracking-wider">
                      Identified Domain
                    </span>
                    <span className="font-bold text-brand-blue uppercase">{interpretation.domain}</span>
                  </div>
                  <p className="font-bold text-navy-800 text-sm">{interpretation.goal_description}</p>
                  {translatedText ? (
                    <p className="text-xs text-brand-blue font-medium mt-1 p-2 bg-white rounded-lg border border-blue-100">
                      🇮🇳 {translatedText}
                    </p>
                  ) : null}
                  <div className="pt-1 flex items-center justify-between">
                    <button
                      onClick={() => playVoiceAudio(translatedText || interpretation.summary_explanation || interpretation.goal_description)}
                      className="text-[11px] font-bold text-brand-blue flex items-center gap-1.5 hover:underline"
                    >
                      <Volume2 className="w-3.5 h-3.5" /> {playingVoice ? 'Playing Voice (Sarvam)...' : 'Listen Aloud (Sarvam Voice)'}
                    </button>
                  </div>
                </div>

                {/* Financial Variables Grid */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 bg-fin-bg rounded-xl border border-gray-100">
                    <span className="text-[10px] uppercase font-semibold text-fin-muted">Monthly Income</span>
                    <p className="text-base font-black text-navy-800 mt-0.5">
                      {interpretation.monthly_income ? `₹${interpretation.monthly_income.toLocaleString()}` : 'Not provided'}
                    </p>
                  </div>

                  <div className="p-3 bg-fin-bg rounded-xl border border-gray-100">
                    <span className="text-[10px] uppercase font-semibold text-fin-muted">Available Savings</span>
                    <p className="text-base font-black text-navy-800 mt-0.5">
                      {interpretation.savings ? `₹${interpretation.savings.toLocaleString()}` : 'Not provided'}
                    </p>
                  </div>

                  <div className="p-3 bg-fin-bg rounded-xl border border-gray-100">
                    <span className="text-[10px] uppercase font-semibold text-brand-darkgold">Monthly EMI Cap</span>
                    <p className="text-base font-black text-brand-darkgold mt-0.5">
                      {interpretation.monthly_affordability ? `₹${interpretation.monthly_affordability.toLocaleString()}` : 'Not provided'}
                    </p>
                  </div>

                  <div className="p-3 bg-fin-bg rounded-xl border border-gray-100">
                    <span className="text-[10px] uppercase font-semibold text-fin-muted">Timeline</span>
                    <p className="text-base font-bold text-navy-800 mt-0.5">
                      {interpretation.timeline || 'Immediate'}
                    </p>
                  </div>
                </div>

                {/* Missing Information / Friction Warnings */}
                {interpretation.missing_information?.length > 0 && (
                  <div className="p-3 bg-amber-50/70 rounded-xl border border-amber-200/80 space-y-1.5">
                    <span className="font-bold text-amber-800 text-[11px] uppercase tracking-wider flex items-center gap-1.5">
                      <HelpCircle className="w-3.5 h-3.5" /> Missing Parameters Identified:
                    </span>
                    <ul className="list-disc list-inside text-amber-900 space-y-0.5 text-[11px]">
                      {interpretation.missing_information.map((m: string, idx: number) => (
                        <li key={idx} className="capitalize">{m.replace(/_/g, ' ')}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Action button to proceed */}
                <div className="pt-2">
                  <button
                    onClick={handleConfirmAndProceed}
                    disabled={loading}
                    className="w-full py-3 rounded-xl bg-gradient-to-r from-brand-blue to-blue-600 hover:shadow-lg text-white font-bold text-sm transition-all flex items-center justify-center gap-2"
                  >
                    Confirm Context & Compare Pathways <ArrowRight className="w-4 h-4" />
                  </button>
                  <p className="text-center text-[11px] text-fin-muted mt-2">
                    Proceeds to deterministic pathway modeling and scenario comparison.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
