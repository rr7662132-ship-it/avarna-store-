import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Sparkles,
  CheckCircle2,
  RotateCcw,
  ShoppingBag,
  ArrowRight,
  Heart,
  ChevronRight,
  Zap,
  Droplets,
  Sprout,
  AlertCircle,
} from 'lucide-react';
import { useProducts } from '../../contexts/ProductContext';
import { useCart } from '../../contexts/CartContext';
import { useWishlist } from '../../contexts/WishlistContext';
import { useProductModal } from '../../contexts/ProductModalContext';
import { Product } from '../../types';
import { formatPrice } from '../../utils/format';
import {
  scoreAndRecommendPlants,
  FloraCriteria,
  WateringLevel,
  SoilType,
  MaintenanceLevel,
} from '../../utils/drFloraEngine';

interface QuizState {
  placement: 'indoor' | 'outdoor' | 'any';
  light: 'low' | 'bright-indirect' | 'direct' | 'bathroom' | 'desk';
  watering: WateringLevel | 'any';
  soil: SoilType | 'any';
  maintenance: MaintenanceLevel;
  petFriendly: 'required' | 'any';
  goal: 'any' | 'clean-air' | 'statement' | 'flowering' | 'luck';
}

const DEFAULT_QUIZ: QuizState = {
  placement: 'indoor',
  light: 'bright-indirect',
  watering: 'any',
  soil: 'any',
  maintenance: 'easy',
  petFriendly: 'any',
  goal: 'any',
};

const placementOptions = [
  { id: 'indoor', label: 'Indoor Room / Office', icon: '🏠' },
  { id: 'outdoor', label: 'Outdoor / Balcony / Terrace', icon: '🌤️' },
  { id: 'any', label: 'Either Indoor or Outdoor', icon: '🌿' },
];

const lightOptions = [
  {
    id: 'low',
    label: 'Low Light / Dim Room',
    desc: 'Bedroom, hallway, or away from sunny windows',
    icon: '🌙',
  },
  {
    id: 'bright-indirect',
    label: 'Bright Indirect Sun',
    desc: 'Living room or near a window with sheer curtain',
    icon: '☀️',
  },
  {
    id: 'direct',
    label: 'Direct Sunlight',
    desc: 'Open balcony, terrace, or south-facing spot',
    icon: '🌞',
  },
  {
    id: 'bathroom',
    label: 'Humid Space / Bathroom',
    desc: 'High ambient humidity and warm steam',
    icon: '🚿',
  },
  {
    id: 'desk',
    label: 'Work Desk / Shelf',
    desc: 'Compact size under indoor room lighting',
    icon: '💻',
  },
];

const wateringOptions: Array<{ id: WateringLevel | 'any'; label: string; desc: string; icon: string }> = [
  {
    id: 'any',
    label: 'Any Watering Routine',
    desc: 'Show all compatible schedules',
    icon: '💧',
  },
  {
    id: 'low',
    label: 'Low / Infrequent',
    desc: 'Once every 2–3 weeks (drought tolerant)',
    icon: '🌵',
  },
  {
    id: 'moderate',
    label: 'Moderate / Weekly',
    desc: 'Water when top 1–2 inches feel dry',
    icon: '🪴',
  },
  {
    id: 'high',
    label: 'Frequent / Moist Soil',
    desc: 'Likes consistently lightly moist soil',
    icon: '🌧️',
  },
];

const soilOptions: Array<{ id: SoilType | 'any'; label: string; desc: string }> = [
  {
    id: 'any',
    label: 'Any / Standard Potting Mix',
    desc: 'No soil restriction — match all suitable plants',
  },
  {
    id: 'sandy-gritty',
    label: 'Sandy / Gritty Cactus Mix',
    desc: 'Fast-draining sandy/perlite soil (zero sogginess)',
  },
  {
    id: 'loamy-well-draining',
    label: 'Well-Draining Loamy Mix',
    desc: 'Balanced garden loam, compost & aerated potting soil',
  },
  {
    id: 'peat-moisture',
    label: 'Moisture-Retentive Cocopeat',
    desc: 'Humus/peat-rich mix that holds soft moisture',
  },
  {
    id: 'bark-hydro',
    label: 'Chunky Bark or Water & Pebbles',
    desc: 'Soilless orchid bark or clean water vases',
  },
];

const maintenanceOptions: Array<{
  id: MaintenanceLevel;
  label: string;
  desc: string;
  badge: string;
}> = [
  {
    id: 'easy',
    label: 'Easy / Low Maintenance',
    desc: 'Resilient and forgiving for busy schedules',
    badge: 'Beginner Friendly',
  },
  {
    id: 'moderate',
    label: 'Balanced / Moderate Care',
    desc: 'Happy to water routinely and mist occasionally',
    badge: 'Standard Care',
  },
  {
    id: 'expert',
    label: 'Hands-On / Enthusiast',
    desc: 'Enjoy pruning, humidity care & feeding routines',
    badge: 'Dedicated Care',
  },
];

const petOptions = [
  {
    id: 'required',
    label: 'Non-Toxic & Pet Safe Only',
    desc: 'Strictly filter out any toxic species for cats & dogs',
    icon: '🐾',
  },
  {
    id: 'any',
    label: 'Any Plant is Fine',
    desc: 'No pets, or plants kept safely out of reach',
    icon: '🌿',
  },
];

const goalOptions = [
  {
    id: 'any',
    label: 'Best Overall Matches',
    desc: 'Highest fit for your light, watering & soil setup',
    icon: '✨',
  },
  {
    id: 'clean-air',
    label: 'Clean Air & Toxin Removal',
    desc: 'Air-purifying foliage that freshens your space',
    icon: '💨',
  },
  {
    id: 'statement',
    label: 'Lush Statement Foliage',
    desc: 'Bold leaves that elevate living spaces',
    icon: '🌴',
  },
  {
    id: 'flowering',
    label: 'Flowering & Colorful Blooms',
    desc: 'Plants that produce vibrant blossoms',
    icon: '🌸',
  },
  {
    id: 'luck',
    label: 'Good Luck & Vastu',
    desc: 'Auspicious plants for prosperity & gifting',
    icon: '🎋',
  },
];

const PlantRecommendationAI: React.FC = () => {
  const { products } = useProducts();
  const { addToCart } = useCart();
  const { toggleWishlist, isInWishlist } = useWishlist();
  const { openProduct } = useProductModal();

  const [step, setStep] = useState<number>(1);
  const [quiz, setQuiz] = useState<QuizState>(DEFAULT_QUIZ);
  const [addedIds, setAddedIds] = useState<{ [id: string]: boolean }>({});

  const handleNext = () => {
    if (step < 4) setStep((prev) => prev + 1);
  };

  const handlePrev = () => {
    if (step > 1) setStep((prev) => prev - 1);
  };

  const handleReset = () => {
    setStep(1);
    setQuiz(DEFAULT_QUIZ);
  };

  const handleAddToCart = (e: React.MouseEvent, product: Product) => {
    e.preventDefault();
    e.stopPropagation();
    addToCart(product, 1);
    setAddedIds((prev) => ({ ...prev, [product.id]: true }));
    setTimeout(() => {
      setAddedIds((prev) => ({ ...prev, [product.id]: false }));
    }, 2000);
  };

  // Accurate multi-criteria recommendation (strictly avoids unsuitable plants)
  const recommendations = useMemo(() => {
    if (!products || products.length === 0) return [];

    const criteria: FloraCriteria = {
      indoor: quiz.placement === 'indoor' ? true : undefined,
      outdoor: quiz.placement === 'outdoor' ? true : undefined,
      light: quiz.light,
      watering: quiz.watering === 'any' ? undefined : quiz.watering,
      soil: quiz.soil === 'any' ? undefined : quiz.soil,
      maintenance: quiz.maintenance,
      petFriendly: quiz.petFriendly === 'required',
      airPurifying: quiz.goal === 'clean-air',
      statement: quiz.goal === 'statement',
      flowering: quiz.goal === 'flowering',
      luck: quiz.goal === 'luck',
    };

    return scoreAndRecommendPlants(products, criteria, 4);
  }, [products, quiz]);

  return (
    <section className="py-20 lg:py-24 bg-gradient-to-b from-cream-50 via-sage-50/40 to-cream-50 relative overflow-hidden">
      {/* Decorative botanical background blurs */}
      <div className="absolute -top-24 -left-24 w-96 h-96 bg-sage-200/30 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-24 -right-24 w-96 h-96 bg-forest-200/20 rounded-full blur-3xl pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-12">
          <div className="inline-flex items-center gap-2 bg-forest-100 text-forest-800 px-4 py-2 rounded-full text-xs sm:text-sm font-semibold tracking-wide uppercase mb-4 shadow-sm">
            <Sparkles className="w-4 h-4 text-forest-600 animate-pulse" />
            <span>AI Plant Matchmaker</span>
          </div>
          <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold text-forest-900 tracking-tight mb-4">
            Find Your Perfect Green Match
          </h2>
          <p className="text-forest-700/80 text-base sm:text-lg leading-relaxed">
            Match plants strictly to your sunlight, watering routine, indoor/outdoor space, soil type, and maintenance level—only suitable plants are recommended.
          </p>
        </div>

        {/* Wizard Container */}
        <div className="bg-white rounded-3xl shadow-xl shadow-forest-900/5 border border-forest-100/60 p-6 sm:p-10 mb-12">
          {/* Progress Indicator */}
          <div className="flex items-center justify-between max-w-xl mx-auto mb-8 sm:mb-10">
            {[1, 2, 3, 4].map((stepNum) => (
              <div key={stepNum} className="flex items-center">
                <button
                  type="button"
                  onClick={() => setStep(stepNum)}
                  className={`w-9 h-9 sm:w-11 sm:h-11 rounded-full flex items-center justify-center font-semibold text-xs sm:text-sm transition-all duration-300 ${
                    step === stepNum
                      ? 'bg-forest-700 text-white shadow-lg shadow-forest-700/30 ring-4 ring-forest-100'
                      : step > stepNum
                      ? 'bg-forest-100 text-forest-800'
                      : 'bg-gray-100 text-gray-400'
                  }`}
                >
                  {step > stepNum ? <CheckCircle2 className="w-5 h-5" /> : stepNum}
                </button>
                {stepNum < 4 && (
                  <div
                    className={`w-12 sm:w-20 h-1 mx-2 rounded-full transition-colors ${
                      step > stepNum ? 'bg-forest-600' : 'bg-gray-200'
                    }`}
                  />
                )}
              </div>
            ))}
          </div>

          {/* STEP 1: Placement (Indoor / Outdoor) & Sunlight */}
          {step === 1 && (
            <div className="animate-fade-in space-y-6 max-w-4xl mx-auto">
              <div className="text-center">
                <span className="text-xs font-semibold text-forest-600 uppercase tracking-wider">
                  Step 1 of 4 • Conditions & Light
                </span>
                <h3 className="font-display text-2xl sm:text-3xl font-bold text-gray-900 mt-1">
                  Where will your plant live & how much sun does it get?
                </h3>
              </div>

              {/* Indoor / Outdoor Selector */}
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2.5">
                  Indoor / Outdoor Environment
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {placementOptions.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        setQuiz((prev) => ({
                          ...prev,
                          placement: opt.id as QuizState['placement'],
                          light:
                            opt.id === 'outdoor' && prev.light !== 'direct'
                              ? 'direct'
                              : opt.id === 'indoor' && prev.light === 'direct'
                              ? 'bright-indirect'
                              : prev.light,
                        }))
                      }
                      className={`px-4 py-3 rounded-xl border text-left transition-all flex items-center gap-2.5 text-sm font-medium ${
                        quiz.placement === opt.id
                          ? 'border-forest-600 bg-forest-50 text-forest-900 ring-2 ring-forest-600/20'
                          : 'border-gray-200 text-gray-700 hover:border-forest-300'
                      }`}
                    >
                      <span className="text-lg">{opt.icon}</span>
                      <span>{opt.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Sunlight Selector */}
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2.5">
                  Sunlight Availability
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {lightOptions.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        setQuiz((prev) => ({
                          ...prev,
                          light: opt.id as QuizState['light'],
                          placement:
                            opt.id === 'direct' && prev.placement === 'indoor'
                              ? 'any'
                              : opt.id === 'low' && prev.placement === 'outdoor'
                              ? 'indoor'
                              : prev.placement,
                        }))
                      }
                      className={`p-5 rounded-2xl border text-left transition-all duration-200 flex flex-col justify-between ${
                        quiz.light === opt.id
                          ? 'border-forest-600 bg-forest-50/60 ring-2 ring-forest-600/20 shadow-md'
                          : 'border-gray-200 hover:border-forest-300 hover:bg-gray-50/50'
                      }`}
                    >
                      <div>
                        <div className="text-2xl mb-2">{opt.icon}</div>
                        <h4 className="font-semibold text-gray-900 text-sm sm:text-base">{opt.label}</h4>
                        <p className="text-xs text-gray-500 mt-1 leading-relaxed">{opt.desc}</p>
                      </div>
                      {quiz.light === opt.id && (
                        <div className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-forest-700">
                          <CheckCircle2 className="w-4 h-4 text-forest-600" />
                          Selected
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: Watering Needs & Soil Type */}
          {step === 2 && (
            <div className="animate-fade-in space-y-6 max-w-4xl mx-auto">
              <div className="text-center">
                <span className="text-xs font-semibold text-forest-600 uppercase tracking-wider">
                  Step 2 of 4 • Watering & Soil
                </span>
                <h3 className="font-display text-2xl sm:text-3xl font-bold text-gray-900 mt-1">
                  Watering frequency & soil type
                </h3>
              </div>

              {/* Watering */}
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2.5 flex items-center gap-1.5">
                  <Droplets className="w-3.5 h-3.5 text-sky-600" />
                  Preferred Watering Needs
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {wateringOptions.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setQuiz((prev) => ({ ...prev, watering: opt.id }))}
                      className={`p-4 rounded-2xl border text-left transition-all flex flex-col justify-between ${
                        quiz.watering === opt.id
                          ? 'border-forest-600 bg-forest-50/60 ring-2 ring-forest-600/20 shadow-sm'
                          : 'border-gray-200 hover:border-forest-300'
                      }`}
                    >
                      <div>
                        <span className="text-xl block mb-1.5">{opt.icon}</span>
                        <h4 className="font-semibold text-gray-900 text-sm">{opt.label}</h4>
                        <p className="text-xs text-gray-500 mt-1">{opt.desc}</p>
                      </div>
                      {quiz.watering === opt.id && (
                        <div className="mt-2.5 flex items-center gap-1 text-xs font-semibold text-forest-700">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Selected
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              </div>

              {/* Soil Type */}
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2.5 flex items-center gap-1.5">
                  <Sprout className="w-3.5 h-3.5 text-amber-700" />
                  Soil / Potting Medium
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {soilOptions.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setQuiz((prev) => ({ ...prev, soil: opt.id }))}
                      className={`p-4 rounded-2xl border text-left transition-all ${
                        quiz.soil === opt.id
                          ? 'border-forest-600 bg-forest-50/60 ring-2 ring-forest-600/20 shadow-sm'
                          : 'border-gray-200 hover:border-forest-300'
                      }`}
                    >
                      <h4 className="font-semibold text-gray-900 text-sm">{opt.label}</h4>
                      <p className="text-xs text-gray-500 mt-1">{opt.desc}</p>
                      {quiz.soil === opt.id && (
                        <div className="mt-2 flex items-center gap-1 text-xs font-semibold text-forest-700">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Selected
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: Maintenance Level & Pet Safety */}
          {step === 3 && (
            <div className="animate-fade-in space-y-6 max-w-4xl mx-auto">
              <div className="text-center">
                <span className="text-xs font-semibold text-forest-600 uppercase tracking-wider">
                  Step 3 of 4 • Care & Safety
                </span>
                <h3 className="font-display text-2xl sm:text-3xl font-bold text-gray-900 mt-1">
                  Maintenance level & pet safety
                </h3>
              </div>

              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2.5">
                  Maintenance Level
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {maintenanceOptions.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setQuiz((prev) => ({ ...prev, maintenance: opt.id }))}
                      className={`p-5 rounded-2xl border text-left transition-all duration-200 flex flex-col justify-between ${
                        quiz.maintenance === opt.id
                          ? 'border-forest-600 bg-forest-50/60 ring-2 ring-forest-600/20 shadow-md'
                          : 'border-gray-200 hover:border-forest-300 hover:bg-gray-50/50'
                      }`}
                    >
                      <div>
                        <span className="inline-block px-2.5 py-1 rounded-full bg-forest-100 text-forest-800 text-[11px] font-semibold mb-2.5">
                          {opt.badge}
                        </span>
                        <h4 className="font-semibold text-gray-900 text-base">{opt.label}</h4>
                        <p className="text-xs text-gray-500 mt-1.5 leading-relaxed">{opt.desc}</p>
                      </div>
                      {quiz.maintenance === opt.id && (
                        <div className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-forest-700">
                          <CheckCircle2 className="w-4 h-4 text-forest-600" />
                          Selected
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2.5">
                  Pet Safety Requirement
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {petOptions.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        setQuiz((prev) => ({
                          ...prev,
                          petFriendly: opt.id as QuizState['petFriendly'],
                        }))
                      }
                      className={`p-5 rounded-2xl border text-left transition-all duration-200 flex items-start gap-4 ${
                        quiz.petFriendly === opt.id
                          ? 'border-forest-600 bg-forest-50/60 ring-2 ring-forest-600/20 shadow-md'
                          : 'border-gray-200 hover:border-forest-300 hover:bg-gray-50/50'
                      }`}
                    >
                      <div className="text-3xl">{opt.icon}</div>
                      <div>
                        <h4 className="font-semibold text-gray-900 text-base">{opt.label}</h4>
                        <p className="text-xs text-gray-500 mt-1 leading-relaxed">{opt.desc}</p>
                        {quiz.petFriendly === opt.id && (
                          <div className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-forest-700">
                            <CheckCircle2 className="w-4 h-4 text-forest-600" />
                            Selected
                          </div>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* STEP 4: Primary Goal */}
          {step === 4 && (
            <div className="animate-fade-in">
              <div className="text-center mb-6">
                <span className="text-xs font-semibold text-forest-600 uppercase tracking-wider">
                  Step 4 of 4 • Botanical Goal
                </span>
                <h3 className="font-display text-2xl sm:text-3xl font-bold text-gray-900 mt-1">
                  What is your primary botanical goal?
                </h3>
                <p className="text-gray-500 text-sm mt-1">
                  Choose a specialty or keep Best Overall Matches
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 max-w-5xl mx-auto">
                {goalOptions.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() =>
                      setQuiz((prev) => ({ ...prev, goal: opt.id as QuizState['goal'] }))
                    }
                    className={`p-5 rounded-2xl border text-left transition-all duration-200 flex flex-col justify-between ${
                      quiz.goal === opt.id
                        ? 'border-forest-600 bg-forest-50/60 ring-2 ring-forest-600/20 shadow-md'
                        : 'border-gray-200 hover:border-forest-300 hover:bg-gray-50/50'
                    }`}
                  >
                    <div>
                      <div className="text-3xl mb-3">{opt.icon}</div>
                      <h4 className="font-semibold text-gray-900 text-sm sm:text-base">{opt.label}</h4>
                      <p className="text-xs text-gray-500 mt-1 leading-relaxed">{opt.desc}</p>
                    </div>
                    {quiz.goal === opt.id && (
                      <div className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-forest-700">
                        <CheckCircle2 className="w-4 h-4 text-forest-600" />
                        Selected
                      </div>
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Wizard Action Bar */}
          <div className="mt-10 pt-6 border-t border-gray-100 flex flex-col sm:flex-row items-center justify-between gap-4 max-w-4xl mx-auto">
            <button
              type="button"
              onClick={handleReset}
              className="text-xs text-gray-500 hover:text-forest-700 font-medium inline-flex items-center gap-1.5 transition-colors order-2 sm:order-1"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset all filters
            </button>

            <div className="flex items-center gap-3 w-full sm:w-auto order-1 sm:order-2">
              {step > 1 && (
                <button
                  type="button"
                  onClick={handlePrev}
                  className="flex-1 sm:flex-initial px-5 py-2.5 border border-gray-300 text-gray-700 rounded-xl text-sm font-semibold hover:bg-gray-50 transition-colors"
                >
                  Back
                </button>
              )}

              {step < 4 ? (
                <button
                  type="button"
                  onClick={handleNext}
                  className="flex-1 sm:flex-initial px-6 py-2.5 bg-forest-700 text-white rounded-xl text-sm font-semibold hover:bg-forest-800 transition-all flex items-center justify-center gap-2 shadow-sm"
                >
                  Next ({recommendations.length} matches)
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <a
                  href="#ai-results"
                  className="flex-1 sm:flex-initial px-6 py-2.5 bg-forest-700 text-white rounded-xl text-sm font-semibold hover:bg-forest-800 transition-all flex items-center justify-center gap-2 shadow-lg shadow-forest-800/25"
                >
                  <Sparkles className="w-4 h-4 text-amber-300" />
                  View {recommendations.length} Accurate Match{recommendations.length === 1 ? '' : 'es'}
                </a>
              )}
            </div>
          </div>
        </div>

        {/* AI Recommendations Showcase */}
        <div id="ai-results" className="scroll-mt-12">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
            <div>
              <div className="flex items-center gap-2">
                <Zap className="w-5 h-5 text-amber-500" />
                <h3 className="font-display text-2xl sm:text-3xl font-bold text-forest-900">
                  Your Recommended Plants
                </h3>
              </div>
              <p className="text-gray-600 text-sm mt-1">
                Strictly filtered & ranked best-first for your sunlight, watering, indoor/outdoor, soil, and maintenance preferences
              </p>
            </div>
            <Link
              to="/shop"
              className="inline-flex items-center gap-1.5 text-forest-700 hover:text-forest-900 text-sm font-semibold group"
            >
              Explore Full Catalog
              <ChevronRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
            </Link>
          </div>

          {recommendations.length === 0 ? (
            <div className="bg-white rounded-3xl border border-amber-200 p-8 text-center max-w-2xl mx-auto shadow-sm">
              <AlertCircle className="w-10 h-10 text-amber-500 mx-auto mb-3" />
              <h4 className="font-display text-xl font-bold text-gray-900 mb-2">
                No Exact Match for This Strict Combination
              </h4>
              <p className="text-sm text-gray-600 mb-5 leading-relaxed">
                None of our plants thrive under all of those exact constraints simultaneously (for example, low-light indoor plants don&apos;t match sandy desert cactus mix or daily watering). Rather than recommending an unsuitable plant, try adjusting watering, soil, or resetting your filters.
              </p>
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-forest-700 hover:bg-forest-800 text-white rounded-xl text-sm font-semibold transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {recommendations.map(({ product, score, reasons, explanation }) => {
                const isAdded = addedIds[product.id];
                const isWished = isInWishlist(product.id);

                return (
                  <div
                    key={product.id}
                    className="bg-white rounded-2xl overflow-hidden border border-gray-100 shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col group"
                  >
                    {/* Image Container with Match Badge */}
                    <div
                      onClick={() => openProduct(product)}
                      className="relative aspect-[4/5] overflow-hidden bg-gray-100 cursor-pointer"
                    >
                      <img
                        src={product.image}
                        alt={product.name}
                        className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                        onError={(e) => {
                          (e.target as HTMLImageElement).src =
                            'https://images.unsplash.com/photo-1463936575829-25148e1db1b8?w=600&h=600&fit=crop';
                        }}
                      />

                      {/* AI Match Score Badge */}
                      <div className="absolute top-3 left-3 bg-forest-800/90 backdrop-blur-md text-amber-300 text-xs font-bold px-3 py-1 rounded-full flex items-center gap-1.5 shadow-md border border-forest-600/40">
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>{score}% Match</span>
                      </div>

                      {/* Wishlist Button */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleWishlist(product.id);
                        }}
                        className={`absolute top-3 right-3 w-8 h-8 rounded-full flex items-center justify-center transition-all ${
                          isWished
                            ? 'bg-rose-500 text-white'
                            : 'bg-white/85 text-gray-600 hover:bg-white hover:text-rose-500 backdrop-blur-sm'
                        }`}
                        aria-label="Toggle wishlist"
                      >
                        <Heart className={`w-4 h-4 ${isWished ? 'fill-current' : ''}`} />
                      </button>
                    </div>

                    {/* Card Content */}
                    <div className="p-5 flex-1 flex flex-col justify-between">
                      <div>
                        <div className="flex items-center justify-between text-xs text-gray-400 mb-1">
                          <span className="uppercase tracking-wider font-semibold text-forest-700">
                            {product.category}
                          </span>
                          <span>{product.sunlight}</span>
                        </div>

                        <h4 className="font-display font-bold text-gray-900 text-lg group-hover:text-forest-700 transition-colors line-clamp-1">
                          <button
                            type="button"
                            onClick={() => openProduct(product)}
                            className="text-left hover:underline"
                          >
                            {product.name}
                          </button>
                        </h4>

                        {product.scientificName && (
                          <p className="text-xs text-gray-400 italic mb-2 line-clamp-1">
                            {product.scientificName}
                          </p>
                        )}

                        {/* Brief AI Explanation */}
                        <p className="mt-2 text-xs text-gray-600 leading-relaxed">
                          {explanation}
                        </p>

                        {/* Key Match Chips */}
                        <div className="mt-2.5 mb-4 space-y-1">
                          {reasons.map((r, idx) => (
                            <div
                              key={idx}
                              className="text-[11px] text-forest-700 bg-forest-50/80 rounded-md px-2 py-1 flex items-center gap-1.5 leading-snug"
                            >
                              <CheckCircle2 className="w-3 h-3 text-forest-600 flex-shrink-0" />
                              <span className="truncate">{r}</span>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="pt-3 border-t border-gray-100 flex items-center justify-between gap-2">
                        <div>
                          <span className="text-base font-bold text-gray-900">
                            {formatPrice(product.price)}
                          </span>
                          {product.originalPrice && product.originalPrice > product.price && (
                            <span className="text-xs text-gray-400 line-through ml-1.5">
                              {formatPrice(product.originalPrice)}
                            </span>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={(e) => handleAddToCart(e, product)}
                          disabled={!product.inStock}
                          className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all ${
                            isAdded
                              ? 'bg-emerald-600 text-white'
                              : product.inStock
                              ? 'bg-forest-700 text-white hover:bg-forest-800'
                              : 'bg-gray-200 text-gray-400 cursor-not-allowed'
                          }`}
                        >
                          <ShoppingBag className="w-3.5 h-3.5" />
                          <span>{isAdded ? 'Added!' : 'Add to Cart'}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

export default PlantRecommendationAI;
