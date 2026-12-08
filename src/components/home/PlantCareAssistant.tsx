import React, { useState, useRef, useEffect } from 'react';
import {
  Stethoscope,
  Activity,
  Droplets,
  Sun,
  ShieldCheck,
  AlertTriangle,
  Send,
  Bot,
  RefreshCw,
  ExternalLink,
  Scissors,
  ShoppingBag,
  Sparkles,
  Check,
  MessageSquare,
} from 'lucide-react';
import { useProducts } from '../../contexts/ProductContext';
import { useCart } from '../../contexts/CartContext';
import { useProductModal } from '../../contexts/ProductModalContext';
import { Product } from '../../types';
import { formatPrice } from '../../utils/format';
import {
  CLINIC_SYMPTOMS,
  FloraConversationState,
  generateDrFloraResponse,
  getPlantTailoredSymptomPrescription,
  isPlantProduct,
} from '../../utils/drFloraEngine';

interface ChatMessage {
  sender: 'user' | 'bot';
  text: string;
  time: string;
  suggestedProducts?: Array<{
    product: Product;
    score?: number;
    reasons: string[];
  }>;
  quickReplies?: string[];
}

interface PlantCareAssistantProps {
  defaultTab?: 'clinic' | 'chat';
}

const presetQuestions = [
  'Suggest a low-light easy plant',
  'Pet-safe air-purifying plants',
  'Flowering plant for sunny balcony',
  'Seasonal watering in India',
  'Why are Monstera leaves not splitting?',
];

/**
 * Lightweight safe inline markdown formatter for **bold** and *italic* segments
 * so Dr. Flora's responses never display raw markdown asterisks.
 */
function renderFormattedText(text: string): React.ReactNode {
  return text.split('\n').map((line, lineIdx) => {
    const parts = line.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
    return (
      <React.Fragment key={lineIdx}>
        {parts.map((part, partIdx) => {
          if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
            return (
              <strong key={partIdx} className="font-semibold text-gray-900">
                {part.slice(2, -2)}
              </strong>
            );
          }
          if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
            return (
              <em key={partIdx} className="italic opacity-90">
                {part.slice(1, -1)}
              </em>
            );
          }
          return <React.Fragment key={partIdx}>{part}</React.Fragment>;
        })}
        {lineIdx < text.split('\n').length - 1 && <br />}
      </React.Fragment>
    );
  });
}

const INITIAL_BOT_MESSAGE: ChatMessage = {
  sender: 'bot',
  text: "Hello! 🌿 I am **Dr. Flora**, Avarna's Botanical AI.\n\nAsk me for **plant suggestions** (e.g., *\"Suggest a low-light pet-safe plant under ₹500\"*) or **plant care fixes** (e.g., *\"Snake plant leaves turning yellow\"* or *\"Hibiscus not blooming\"*)!",
  time: 'Just now',
  quickReplies: [
    'Suggest a low-light easy plant',
    'Pet-safe indoor plants',
    'Flowering plants for sunny balcony',
    'Why are my plant leaves turning yellow?',
  ],
};

const PlantCareAssistant: React.FC<PlantCareAssistantProps> = ({ defaultTab = 'clinic' }) => {
  const { products } = useProducts();
  const { addToCart } = useCart();
  const { openProduct } = useProductModal();

  const [activeTab, setActiveTab] = useState<'clinic' | 'chat'>(defaultTab);
  const [selectedSymptomId, setSelectedSymptomId] = useState<string>('yellow-leaves');
  const [selectedPlantId, setSelectedPlantId] = useState<string>('general');

  // Chat & conversational memory state
  const [messages, setMessages] = useState<ChatMessage[]>([INITIAL_BOT_MESSAGE]);
  const [floraState, setFloraState] = useState<FloraConversationState>({});
  const [inputQuery, setInputQuery] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [addedIds, setAddedIds] = useState<{ [id: string]: boolean }>({});

  const chatScrollRef = useRef<HTMLDivElement>(null);

  const plantCatalog = products.filter(isPlantProduct);
  const selectedPlant = plantCatalog.find((p) => p.id === selectedPlantId);
  const baseSymptom = CLINIC_SYMPTOMS.find((s) => s.id === selectedSymptomId) || CLINIC_SYMPTOMS[0];
  const currentSymptom = getPlantTailoredSymptomPrescription(baseSymptom, selectedPlant);

  const relatedAccessories = currentSymptom.accessoryIds
    .map((id) => products.find((p) => p.id === id))
    .filter((p): p is Product => Boolean(p));

  useEffect(() => {
    if (chatScrollRef.current && activeTab === 'chat') {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [messages, isTyping, activeTab]);

  const handleAddSuggestedToCart = (product: Product) => {
    addToCart(product, 1);
    setAddedIds((prev) => ({ ...prev, [product.id]: true }));
    setTimeout(() => {
      setAddedIds((prev) => ({ ...prev, [product.id]: false }));
    }, 1800);
  };

  const handleSendMessage = (textToSend?: string) => {
    const query = (textToSend || inputQuery).trim();
    if (!query || isTyping) return;

    const userMsg: ChatMessage = {
      sender: 'user',
      text: query,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!textToSend) setInputQuery('');
    setIsTyping(true);

    setTimeout(() => {
      const response = generateDrFloraResponse(query, products, floraState);
      setFloraState(response.nextState);
      setMessages((prev) => [
        ...prev,
        {
          sender: 'bot',
          text: response.text,
          suggestedProducts: response.suggestedProducts,
          quickReplies: response.quickReplies,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
      setIsTyping(false);
    }, 350);
  };

  const handleAskInChatFromClinic = () => {
    const plantLabel = selectedPlant ? selectedPlant.name : 'my houseplant';
    const prompt = `${plantLabel} has ${currentSymptom.label.toLowerCase()}`;
    setActiveTab('chat');
    setTimeout(() => handleSendMessage(prompt), 50);
  };

  const handleResetChat = () => {
    setMessages([INITIAL_BOT_MESSAGE]);
    setFloraState({});
  };

  return (
    <section id="plant-care-assistant" className="py-16 lg:py-20 bg-white relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="text-center max-w-3xl mx-auto mb-10">
          <div className="inline-flex items-center gap-2 bg-emerald-100 text-emerald-800 px-4 py-2 rounded-full text-xs sm:text-sm font-semibold tracking-wide uppercase mb-4 shadow-sm">
            <Stethoscope className="w-4 h-4 text-emerald-700" />
            <span>AI Botanical Doctor & Advisor</span>
          </div>
          <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold text-forest-900 tracking-tight mb-4">
            Plant Care Assistant & Clinic
          </h2>
          <p className="text-forest-700/80 text-base sm:text-lg leading-relaxed">
            Diagnose plant symptoms by species or chat interactively with Dr. Flora AI for accurate care steps and plant recommendations.
          </p>

          {/* Mode Tabs */}
          <div className="inline-flex p-1.5 bg-gray-100 rounded-2xl mt-7 border border-gray-200">
            <button
              type="button"
              onClick={() => setActiveTab('clinic')}
              className={`flex items-center gap-2 px-5 sm:px-6 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                activeTab === 'clinic'
                  ? 'bg-white text-forest-900 shadow-md shadow-gray-200'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              <Activity className="w-4 h-4 text-emerald-600" />
              <span>Symptom Checker</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('chat')}
              className={`flex items-center gap-2 px-5 sm:px-6 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                activeTab === 'chat'
                  ? 'bg-white text-forest-900 shadow-md shadow-gray-200'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              <Bot className="w-4 h-4 text-forest-600" />
              <span>Ask Dr. Flora AI</span>
            </button>
          </div>
        </div>

        {/* TAB 1: Plant-Aware Symptom Checker */}
        {activeTab === 'clinic' && (
          <div className="animate-fade-in grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left Column: Plant + Symptom Selector */}
            <div className="lg:col-span-5 space-y-4">
              <div className="bg-cream-50/70 p-5 rounded-2xl border border-cream-100">
                <label className="block text-xs font-semibold uppercase tracking-wider text-forest-800 mb-2">
                  Select Your Plant (Tailors Prescription)
                </label>
                <select
                  value={selectedPlantId}
                  onChange={(e) => setSelectedPlantId(e.target.value)}
                  className="w-full bg-white border border-gray-200 rounded-xl px-4 py-2.5 text-sm text-gray-800 focus:ring-2 focus:ring-forest-600 outline-none"
                >
                  <option value="general">🌿 General Houseplant</option>
                  {plantCatalog.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.sunlight})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2.5">
                <p className="text-xs font-bold uppercase tracking-wider text-gray-500 px-1">
                  What issue are you noticing?
                </p>
                {CLINIC_SYMPTOMS.map((sym) => (
                  <button
                    key={sym.id}
                    type="button"
                    onClick={() => setSelectedSymptomId(sym.id)}
                    className={`w-full text-left p-4 rounded-2xl border transition-all flex items-center justify-between ${
                      selectedSymptomId === sym.id
                        ? 'border-forest-600 bg-forest-50/70 shadow-sm ring-1 ring-forest-500/30'
                        : 'border-gray-200 hover:border-gray-300 bg-white'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-2xl">{sym.icon}</span>
                      <div>
                        <h4 className="font-semibold text-gray-900 text-sm">{sym.label}</h4>
                        <p className="text-xs text-gray-500 line-clamp-1">{sym.shortDesc}</p>
                      </div>
                    </div>

                    <span
                      className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                        sym.severity === 'critical'
                          ? 'bg-rose-100 text-rose-700'
                          : sym.severity === 'moderate'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {sym.severity}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Right Column: Plant-Tailored AI Diagnosis Prescription Card */}
            <div className="lg:col-span-7 bg-white rounded-3xl border border-gray-200 shadow-xl shadow-forest-900/5 p-6 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-6 border-b border-gray-100">
                <div className="flex items-center gap-3">
                  <span className="text-4xl">{currentSymptom.icon}</span>
                  <div>
                    <span className="text-xs font-bold uppercase tracking-wider text-forest-700">
                      Prescription for {selectedPlant ? selectedPlant.name : 'General Houseplant'}
                    </span>
                    <h3 className="font-display text-2xl font-bold text-gray-900">
                      {currentSymptom.diagnosis}
                    </h3>
                  </div>
                </div>

                <div className="flex items-center gap-2 bg-emerald-50 text-emerald-800 px-3 py-1.5 rounded-full text-xs font-semibold border border-emerald-200">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  <span>Curable Condition</span>
                </div>
              </div>

              {/* Root Cause Section */}
              <div className="py-5 border-b border-gray-100">
                <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2 flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-amber-500" />
                  Underlying Root Cause
                </h4>
                <p className="text-gray-700 text-sm leading-relaxed bg-amber-50/60 p-3.5 rounded-xl border border-amber-100">
                  {currentSymptom.rootCause}
                </p>
              </div>

              {/* Immediate First Aid / Action Plan */}
              <div className="py-5 border-b border-gray-100">
                <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-3 flex items-center gap-1.5">
                  <Scissors className="w-4 h-4 text-forest-600" />
                  Actionable Remedy & First Aid Steps
                </h4>
                <div className="space-y-2.5">
                  {currentSymptom.remedySteps.map((step, idx) => (
                    <div key={idx} className="flex items-start gap-2.5 text-sm text-gray-700">
                      <div className="w-5 h-5 rounded-full bg-forest-100 text-forest-800 flex items-center justify-center text-xs font-bold flex-shrink-0 mt-0.5">
                        {idx + 1}
                      </div>
                      <span className="leading-relaxed">{step}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Adjustments: Water & Light */}
              <div className="py-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 bg-sky-50/70 rounded-2xl border border-sky-100">
                  <div className="flex items-center gap-2 text-sky-800 font-semibold text-xs uppercase tracking-wider mb-1.5">
                    <Droplets className="w-4 h-4 text-sky-600" />
                    Watering Protocol
                  </div>
                  <p className="text-xs text-gray-700 leading-relaxed">
                    {currentSymptom.wateringAdvice}
                  </p>
                </div>

                <div className="p-4 bg-amber-50/70 rounded-2xl border border-amber-100">
                  <div className="flex items-center gap-2 text-amber-800 font-semibold text-xs uppercase tracking-wider mb-1.5">
                    <Sun className="w-4 h-4 text-amber-600" />
                    Lighting Requirement
                  </div>
                  <p className="text-xs text-gray-700 leading-relaxed">
                    {currentSymptom.lightAdvice}
                  </p>
                </div>
              </div>

              {/* Real Store Care Products & Interactive Chat CTA */}
              <div className="pt-4 border-t border-gray-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-2 text-xs text-gray-600">
                  <span className="font-semibold text-gray-800">Helpful essentials:</span>
                  {relatedAccessories.map((acc) => (
                    <button
                      key={acc.id}
                      type="button"
                      onClick={() => openProduct(acc)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-forest-50 hover:bg-forest-100 text-forest-800 font-medium border border-forest-200 transition-colors"
                    >
                      <span>{acc.name}</span>
                      <ExternalLink className="w-3 h-3" />
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={handleAskInChatFromClinic}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-forest-700 hover:bg-forest-800 text-white rounded-xl text-xs font-semibold transition-colors whitespace-nowrap"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>Ask Dr. Flora Follow-Up</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: Interactive AI Botanical Chatbot */}
        {activeTab === 'chat' && (
          <div className="animate-fade-in max-w-4xl mx-auto bg-white rounded-3xl border border-gray-200 shadow-xl shadow-forest-900/5 overflow-hidden flex flex-col h-[620px]">
            {/* Chat Header */}
            <div className="p-4 sm:p-5 bg-forest-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-forest-700 flex items-center justify-center border border-forest-600">
                  <Bot className="w-5 h-5 text-emerald-300" />
                </div>
                <div>
                  <h3 className="font-semibold text-sm sm:text-base flex items-center gap-2">
                    Dr. Flora AI
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  </h3>
                  <p className="text-xs text-emerald-200">
                    Interactive Plant Advisor & Doctor • Live Catalog Matchmaker
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleResetChat}
                className="text-xs text-forest-300 hover:text-white flex items-center gap-1 transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Reset Chat
              </button>
            </div>

            {/* Chat Messages Log */}
            <div
              ref={chatScrollRef}
              className="flex-1 p-4 sm:p-6 overflow-y-auto space-y-4 bg-gray-50/50"
            >
              {messages.map((msg, index) => (
                <div
                  key={index}
                  className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[88%] sm:max-w-[78%] rounded-2xl p-4 text-sm leading-relaxed ${
                      msg.sender === 'user'
                        ? 'bg-forest-700 text-white rounded-tr-none shadow-md shadow-forest-700/20'
                        : 'bg-white text-gray-800 border border-gray-200 rounded-tl-none shadow-sm'
                    }`}
                  >
                    <div>
                      {msg.sender === 'bot' ? renderFormattedText(msg.text) : msg.text}
                    </div>

                    {/* Interactive Suggested Plant Cards inside Chat */}
                    {msg.sender === 'bot' &&
                      msg.suggestedProducts &&
                      msg.suggestedProducts.length > 0 && (
                        <div className="mt-3 pt-3 border-t border-gray-100 space-y-2.5">
                          {msg.suggestedProducts.map(({ product, score, reasons }) => {
                            const isAdded = addedIds[product.id];
                            return (
                              <div
                                key={product.id}
                                className="flex items-center gap-3 p-2.5 rounded-xl bg-cream-50/80 border border-forest-100 hover:border-forest-300 transition-colors"
                              >
                                <button
                                  type="button"
                                  onClick={() => openProduct(product)}
                                  className="w-14 h-16 rounded-lg overflow-hidden flex-shrink-0 bg-gray-100"
                                >
                                  <img
                                    src={product.image}
                                    alt={product.name}
                                    className="w-full h-full object-cover"
                                  />
                                </button>

                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() => openProduct(product)}
                                      className="font-semibold text-gray-900 text-xs sm:text-sm hover:text-forest-700 truncate text-left"
                                    >
                                      {product.name}
                                    </button>
                                    {score && (
                                      <span className="inline-flex items-center gap-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-forest-800 text-amber-300 flex-shrink-0">
                                        <Sparkles className="w-2.5 h-2.5" />
                                        {score}%
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-[11px] text-gray-500 truncate">
                                    {reasons.join(' • ')}
                                  </p>
                                  <div className="mt-1 flex items-center gap-2">
                                    <span className="text-xs font-bold text-forest-800">
                                      {formatPrice(product.price)}
                                    </span>
                                    {product.petFriendly && (
                                      <span className="text-[10px] bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded-full font-medium">
                                        Pet-Safe
                                      </span>
                                    )}
                                  </div>
                                </div>

                                <div className="flex flex-col gap-1.5 flex-shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => handleAddSuggestedToCart(product)}
                                    disabled={!product.inStock}
                                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold flex items-center gap-1 transition-colors ${
                                      isAdded
                                        ? 'bg-emerald-600 text-white'
                                        : product.inStock
                                        ? 'bg-forest-700 hover:bg-forest-800 text-white'
                                        : 'bg-gray-200 text-gray-400 cursor-not-allowed'
                                    }`}
                                  >
                                    {isAdded ? (
                                      <>
                                        <Check className="w-3 h-3" />
                                        <span>Added</span>
                                      </>
                                    ) : (
                                      <>
                                        <ShoppingBag className="w-3 h-3" />
                                        <span>Add</span>
                                      </>
                                    )}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => openProduct(product)}
                                    className="text-[11px] text-center font-medium text-forest-700 hover:underline"
                                  >
                                    Details
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}

                    <div
                      className={`text-[10px] mt-2 text-right ${
                        msg.sender === 'user' ? 'text-forest-200' : 'text-gray-400'
                      }`}
                    >
                      {msg.time}
                    </div>
                  </div>

                  {/* Interactive Contextual Quick-Reply Chips on the latest bot message */}
                  {msg.sender === 'bot' &&
                    index === messages.length - 1 &&
                    msg.quickReplies &&
                    msg.quickReplies.length > 0 &&
                    !isTyping && (
                      <div className="mt-2 flex flex-wrap gap-1.5 max-w-[88%]">
                        {msg.quickReplies.map((reply, rIdx) => (
                          <button
                            key={rIdx}
                            type="button"
                            onClick={() => handleSendMessage(reply)}
                            className="px-3 py-1.5 rounded-full bg-emerald-50 hover:bg-forest-700 text-forest-800 hover:text-white text-xs font-medium transition-colors border border-emerald-200"
                          >
                            {reply}
                          </button>
                        ))}
                      </div>
                    )}
                </div>
              ))}

              {isTyping && (
                <div className="flex justify-start">
                  <div className="bg-white border border-gray-200 rounded-2xl rounded-tl-none p-4 shadow-sm flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-forest-600 animate-bounce" />
                    <div
                      className="w-2 h-2 rounded-full bg-forest-600 animate-bounce"
                      style={{ animationDelay: '0.2s' }}
                    />
                    <div
                      className="w-2 h-2 rounded-full bg-forest-600 animate-bounce"
                      style={{ animationDelay: '0.4s' }}
                    />
                    <span className="text-xs text-gray-400 ml-1">Dr. Flora is thinking...</span>
                  </div>
                </div>
              )}
            </div>

            {/* Preset Questions Chips */}
            <div className="p-3 bg-white border-t border-gray-100 flex items-center gap-2 overflow-x-auto scrollbar-none">
              <span className="text-[11px] font-bold uppercase text-gray-400 whitespace-nowrap px-1">
                Try asking:
              </span>
              {presetQuestions.map((q, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleSendMessage(q)}
                  className="px-3 py-1.5 rounded-full bg-gray-100 hover:bg-forest-50 hover:text-forest-800 text-gray-600 text-xs whitespace-nowrap transition-colors border border-gray-200"
                >
                  {q}
                </button>
              ))}
            </div>

            {/* Chat Input Bar */}
            <div className="p-3 sm:p-4 bg-white border-t border-gray-200">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSendMessage();
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  value={inputQuery}
                  onChange={(e) => setInputQuery(e.target.value)}
                  placeholder="Ask for suggestions ('low-light pet-safe plant under 500') or care ('Snake plant yellow leaves')..."
                  className="flex-1 px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-900 focus:bg-white focus:ring-2 focus:ring-forest-600 focus:border-forest-600 outline-none"
                />
                <button
                  type="submit"
                  disabled={!inputQuery.trim() || isTyping}
                  className="p-3 bg-forest-700 hover:bg-forest-800 text-white rounded-xl transition-all disabled:opacity-40"
                  aria-label="Send message"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};

export default PlantCareAssistant;
