import React, { useState, useEffect, useRef } from 'react';
import { 
  Phone, PhoneOff, Mic, MicOff, Volume2, VolumeX, Sparkles, 
  CheckCircle2, Clock, Send, RefreshCw, ShoppingBag, MapPin, 
  User, AlertCircle, Play, Pause, ChevronRight, X, PhoneCall, ShieldCheck
} from 'lucide-react';
import { MenuItem, Order, SiteSettings } from '../types';
import { soundEngine } from '../lib/soundEffects';

interface AiPhoneCallAgentModalProps {
  isOpen: boolean;
  onClose: () => void;
  siteSettings: SiteSettings;
  menuItems: MenuItem[];
  onOrderPlaced?: (order: Order) => void;
  restaurantId?: string | number;
  initialCallerPhone?: string;
}

interface MessageItem {
  sender: 'ai' | 'user' | 'system';
  text: string;
  time: string;
}

export const AiPhoneCallAgentModal: React.FC<AiPhoneCallAgentModalProps> = ({
  isOpen,
  onClose,
  siteSettings,
  menuItems = [],
  onOrderPlaced,
  restaurantId = '1',
  initialCallerPhone = '+90 555 123 4567'
}) => {
  const restaurantName = siteSettings.brandName || siteSettings.name || 'المطعم';
  const aiPhone = siteSettings.aiPhoneNumber || '+90 212 111 00 00';
  const language = siteSettings.aiPhoneLanguage || 'ar'; // 'ar' | 'tr' | 'en'

  // Call States: 'idle' | 'ringing' | 'connected' | 'ended'
  const [callState, setCallState] = useState<'ringing' | 'connected' | 'ended'>('ringing');
  const [callDuration, setCallDuration] = useState<number>(0);
  const [isMicMuted, setIsMicMuted] = useState<boolean>(false);
  const [isSpeakerMuted, setIsSpeakerMuted] = useState<boolean>(false);
  const [isAiSpeaking, setIsAiSpeaking] = useState<boolean>(false);
  const [isListening, setIsListening] = useState<boolean>(false);
  const [manualInput, setManualInput] = useState<string>('');

  // Conversation & Order State
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [extractedItems, setExtractedItems] = useState<{ id: number; name: string; qty: number; price: number; notes?: string }[]>([]);
  const [customerName, setCustomerName] = useState<string>('أحمد العلي');
  const [customerPhone, setCustomerPhone] = useState<string>(initialCallerPhone);
  const [deliveryAddress, setDeliveryAddress] = useState<string>('إسطنبول - الفاتح - شارع أكدنيز');
  const [isConfirmed, setIsConfirmed] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [confirmedOrderId, setConfirmedOrderId] = useState<string | null>(null);

  // Audio References
  const timerRef = useRef<any>(null);
  const recognitionRef = useRef<any>(null);
  const chatScrollRef = useRef<HTMLDivElement>(null);
  const audioRingIntervalRef = useRef<any>(null);

  // Greetings by Language
  const getGreeting = () => {
    if (siteSettings.aiPhoneWelcomeMessage && siteSettings.aiPhoneWelcomeMessage.trim()) {
      return siteSettings.aiPhoneWelcomeMessage;
    }
    if (language === 'tr') {
      return `Hoş geldiniz, ${restaurantName}! Size nasıl yardımcı olabilirim?`;
    }
    if (language === 'en') {
      return `Welcome, this is ${restaurantName}! How can I help you?`;
    }
    return `أهلاً وسهلاً معك ${restaurantName}! كيف بخدمتك ؟`;
  };

  // Play realistic ringing tone
  const playRingtone = () => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(440, ctx.currentTime);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 1.2);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 1.2);
    } catch {}
  };

  // Text-To-Speech helper
  const speakText = (text: string) => {
    if (isSpeakerMuted) return;
    try {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.rate = 1.05;
        utterance.pitch = 1.02;

        if (language === 'tr') {
          utterance.lang = 'tr-TR';
        } else if (language === 'en') {
          utterance.lang = 'en-US';
        } else {
          utterance.lang = 'ar-EG-u-nu-latn';
        }

        utterance.onstart = () => setIsAiSpeaking(true);
        utterance.onend = () => setIsAiSpeaking(false);
        utterance.onerror = () => setIsAiSpeaking(false);

        window.speechSynthesis.speak(utterance);
      }
    } catch {
      setIsAiSpeaking(false);
    }
  };

  // Initialize Call Flow
  useEffect(() => {
    if (!isOpen) return;

    setCallState('ringing');
    setCallDuration(0);
    setMessages([]);
    setExtractedItems([]);
    setIsConfirmed(false);
    setConfirmedOrderId(null);

    // Play ringing tone
    playRingtone();
    audioRingIntervalRef.current = setInterval(() => {
      playRingtone();
    }, 2400);

    // Auto answer after 3 seconds for realistic simulation or let user click answer
    const autoAnswerTimer = setTimeout(() => {
      handleAnswerCall();
    }, 2800);

    return () => {
      if (audioRingIntervalRef.current) clearInterval(audioRingIntervalRef.current);
      if (timerRef.current) clearInterval(timerRef.current);
      clearTimeout(autoAnswerTimer);
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
      stopListening();
    };
  }, [isOpen]);

  // Handle answering call
  const handleAnswerCall = () => {
    if (audioRingIntervalRef.current) clearInterval(audioRingIntervalRef.current);
    setCallState('connected');
    soundEngine.playRobotChirp(880, 0.08);

    // Start Call Timer
    timerRef.current = setInterval(() => {
      setCallDuration((prev) => prev + 1);
    }, 1000);

    // Send AI initial greeting
    const greeting = getGreeting();
    const nowStr = new Date().toLocaleTimeString('ar-EG-u-nu-latn', { hour: '2-digit', minute: '2-digit' });
    setMessages([
      { sender: 'system', text: `📞 اتصل العميل من الرقم: ${customerPhone}`, time: nowStr },
      { sender: 'ai', text: greeting, time: nowStr }
    ]);
    speakText(greeting);

    // Init Speech Recognition
    startListening();
  };

  // Initialize Speech Recognition (Web Speech API)
  const startListening = () => {
    try {
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (!SpeechRecognition) return;

      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = false;
      recognition.lang = language === 'tr' ? 'tr-TR' : language === 'en' ? 'en-US' : 'ar-EG-u-nu-latn';

      recognition.onstart = () => setIsListening(true);
      recognition.onend = () => setIsListening(false);
      recognition.onerror = () => setIsListening(false);

      recognition.onresult = (event: any) => {
        const lastResult = event.results[event.results.length - 1];
        if (lastResult && lastResult[0]) {
          const transcript = lastResult[0].transcript;
          handleUserSpeech(transcript);
        }
      };

      recognition.start();
      recognitionRef.current = recognition;
    } catch {}
  };

  const stopListening = () => {
    try {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
        recognitionRef.current = null;
      }
    } catch {}
    setIsListening(false);
  };

  // End Call
  const handleEndCall = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (audioRingIntervalRef.current) clearInterval(audioRingIntervalRef.current);
    stopListening();
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    setCallState('ended');
    soundEngine.playRobotChirp(320, 0.1);
  };

  // Scroll messages to bottom
  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [messages]);

  // Parse items from user speech
  const analyzeUserMessage = (userText: string) => {
    const textLower = userText.toLowerCase();
    const newItems: { id: number; name: string; qty: number; price: number; notes?: string }[] = [...extractedItems];

    // Detect quantity words in Arabic / Turkish / English
    let qty = 1;
    if (textLower.includes('2') || textLower.includes('اثنان') || textLower.includes('حبتين') || textLower.includes('2 adet') || textLower.includes('iki') || textLower.includes('two')) qty = 2;
    if (textLower.includes('3') || textLower.includes('ثلاثة') || textLower.includes('3 adet') || textLower.includes('üç') || textLower.includes('three')) qty = 3;
    if (textLower.includes('4') || textLower.includes('أربعة') || textLower.includes('4 adet') || textLower.includes('dört') || textLower.includes('four')) qty = 4;
    if (textLower.includes('5') || textLower.includes('خمسة') || textLower.includes('5 adet') || textLower.includes('beş') || textLower.includes('five')) qty = 5;

    // Detect notes & modifications
    let notes = '';
    if (textLower.includes('بدون بصل') || textLower.includes('soğansız')) notes += 'بدون بصل ';
    if (textLower.includes('ثوم زيادة') || textLower.includes('bol sarımsak')) notes += 'ثوم زيادة ';
    if (textLower.includes('حار') || textLower.includes('acılı')) notes += 'حار حراق ';
    if (textLower.includes('بدون كبيس') || textLower.includes('turşusuz')) notes += 'بدون مخلل ';
    if (textLower.includes('بدون طماطم') || textLower.includes('domatessiz')) notes += 'بدون طماطم ';

    // Search inside menuItems for match
    let foundMatch = false;
    for (const item of menuItems) {
      const matchNameAr = item.name && textLower.includes(item.name.toLowerCase());
      const matchNameTr = item.nameTr && textLower.includes(item.nameTr.toLowerCase());
      const matchNameEn = item.nameEn && textLower.includes(item.nameEn.toLowerCase());

      // Keywords match
      const isShawarma = (textLower.includes('شاورما') || textLower.includes('döner') || textLower.includes('shawarma')) && item.name.includes('شاورما');
      const isBurger = (textLower.includes('برجر') || textLower.includes('burger')) && item.name.includes('برجر');
      const isPizza = (textLower.includes('بيتزا') || textLower.includes('pizza')) && item.name.includes('بيتزا');
      const isFries = (textLower.includes('بطاطا') || textLower.includes('patates') || textLower.includes('fries')) && item.name.includes('بطاطا');
      const isDrink = (textLower.includes('كولا') || textLower.includes('ayran') || textLower.includes('عيران') || textLower.includes('بيبسي')) && (item.category === 'cold_drinks');
      const isPide = (textLower.includes('بيادي') || textLower.includes('pide') || textLower.includes('لحم بعجين')) && item.category === 'pide_lahmacun';

      if (matchNameAr || matchNameTr || matchNameEn || isShawarma || isBurger || isPizza || isFries || isDrink || isPide) {
        foundMatch = true;
        const existingIdx = newItems.findIndex(i => i.id === item.id);
        if (existingIdx >= 0) {
          newItems[existingIdx].qty += qty;
          if (notes) newItems[existingIdx].notes = `${newItems[existingIdx].notes || ''} ${notes}`.trim();
        } else {
          newItems.push({
            id: item.id,
            name: item.name,
            price: item.price,
            qty: qty,
            notes: notes.trim()
          });
        }
        break; // Match first prime item
      }
    }

    // Default sample fallback if general ordering intent was expressed
    if (!foundMatch && (textLower.includes('طلب') || textLower.includes('بدي') || textLower.includes('أريد') || textLower.includes('sipariş') || textLower.includes('order'))) {
      const sampleItem = menuItems[0] || { id: 1, name: 'شاورما دجاج ممتازة', price: 110 };
      newItems.push({
        id: sampleItem.id,
        name: sampleItem.name,
        price: sampleItem.price,
        qty: qty,
        notes: notes.trim()
      });
    }

    // Extract customer address / name if present
    if (textLower.includes('عنوان') || textLower.includes('الفاتح') || textLower.includes('شارع') || textLower.includes('adres') || textLower.includes('street')) {
      setDeliveryAddress('إسطنبول - الفاتح - ' + userText);
    }
    if (textLower.includes('اسمي') || textLower.includes('adınız') || textLower.includes('my name')) {
      const parts = userText.split(/اسمي|adınız|my name is/i);
      if (parts[1]) setCustomerName(parts[1].trim());
    }

    setExtractedItems(newItems);

    // Compute total
    const total = newItems.reduce((acc, curr) => acc + (curr.qty * curr.price), 0);

    // Generate AI natural response
    let aiResponse = '';
    if (newItems.length > 0) {
      const itemsListStr = newItems.map(i => `${i.qty} ${i.name} ${i.notes ? `(${i.notes})` : ''}`).join('، و ');
      if (language === 'tr') {
        aiResponse = `Harika! Siparişinize ekledim: ${itemsListStr}. Toplam tutar: ${total} ₺. Başka bir arzunuz var mı, yoksa siparişi mutfağa ve kasaya onaylayayım mı?`;
      } else if (language === 'en') {
        aiResponse = `Perfect! Added to your order: ${itemsListStr}. Total amount is ${total} ₺. Would you like anything else, or should I confirm the order for you?`;
      } else {
        aiResponse = `ممتاز جداً! سجّلت لك: ${itemsListStr}. الإجمالي هو ${total} ليرة تركية. هل ترغب بإضافة أي صنف آخر أو نعتمد الطلب ونسلّمه للمطبخ والكاشير؟`;
      }
    } else {
      if (language === 'tr') {
        aiResponse = `Sizi dinliyorum, menümüzden hangi yemeği hazırlamamızı istersiniz? Örneğin şavarma, pide veya tatlı?`;
      } else if (language === 'en') {
        aiResponse = `I am listening! What would you like from our menu? For example, shawarma, Turkish pide, or desserts?`;
      } else {
        aiResponse = `تفضل يا غالي، أنا سامعك بكل وضوح! شو بتحب نحضرلك من المنيو؟ شاورما، مشاوي، بيتزا، فطائر بيادي أو حلويات؟`;
      }
    }

    return aiResponse;
  };

  // Handle user speech or text input
  const handleUserSpeech = (userText: string) => {
    if (!userText.trim()) return;
    const nowStr = new Date().toLocaleTimeString('ar-EG-u-nu-latn', { hour: '2-digit', minute: '2-digit' });

    // Append User message
    const userMsg: MessageItem = { sender: 'user', text: userText, time: nowStr };
    setMessages(prev => [...prev, userMsg]);

    // Check if user is confirming
    const confirmWords = ['نعم', 'أكد', 'تمام', 'اعتمد', 'أرسل', 'evet', 'onayla', 'tamam', 'yes', 'confirm', 'send'];
    const isConfirming = confirmWords.some(w => userText.toLowerCase().includes(w));

    if (isConfirming && extractedItems.length > 0) {
      finalizeAndSubmitOrder();
      return;
    }

    // Process & analyze
    setTimeout(() => {
      const aiResponse = analyzeUserMessage(userText);
      const aiMsg: MessageItem = { sender: 'ai', text: aiResponse, time: new Date().toLocaleTimeString('ar-EG-u-nu-latn', { hour: '2-digit', minute: '2-digit' }) };
      setMessages(prev => [...prev, aiMsg]);
      speakText(aiResponse);
    }, 600);
  };

  // Finalize Order and Dispatch to POS & KDS
  const finalizeAndSubmitOrder = async () => {
    if (extractedItems.length === 0) return;
    setIsSubmitting(true);

    const total = extractedItems.reduce((acc, curr) => acc + (curr.qty * curr.price), 0);
    const orderId = `ORD-TEL-${Date.now().toString().slice(-4)}`;

    const officialOrder: Order = {
      id: orderId,
      table: 'طلب هاتفي آلي 📞',
      customerName: customerName,
      customerPhone: customerPhone,
      customerAddress: deliveryAddress,
      deliveryAddress: deliveryAddress,
      type: deliveryAddress ? 'توصيل' : 'سفري',
      status: 'pending',
      orderSource: 'ai_phone_call',
      isAiPhoneOrder: true,
      aiPhoneDetails: {
        callerPhone: customerPhone,
        assistantId: siteSettings.vapiAssistantId || 'vapi_menupro_phone_agent',
        callDuration: `${Math.floor(callDuration / 60)}m ${callDuration % 60}s`,
        transcript: messages.map(m => `${m.sender}: ${m.text}`).join('\n')
      },
      items: extractedItems.map(it => ({
        id: it.id,
        name: it.name,
        price: it.price,
        qty: it.qty,
        quantity: it.qty,
        notes: it.notes
      })),
      total: total,
      totalAmountTL: total,
      time: new Date().toLocaleTimeString('ar-EG-u-nu-latn', { hour: '2-digit', minute: '2-digit' }),
      notes: `📞 طلب هاتف صوتي آلي من: ${customerName} (${customerPhone}) - العنوان: ${deliveryAddress}`
    };

    // Call Cloud Webhook Endpoint (/api/v1/saas/phone-order)
    try {
      await fetch('/api/v1/saas/phone-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          restaurantId: String(restaurantId),
          customerName: customerName,
          customerPhone: customerPhone,
          deliveryAddress: deliveryAddress,
          items: extractedItems,
          totalAmountTL: total,
          notes: officialOrder.notes,
          callDuration: `${Math.floor(callDuration / 60)}m ${callDuration % 60}s`,
          vapiAssistantId: siteSettings.vapiAssistantId || 'vapi_menupro_phone_agent'
        })
      });
    } catch (e) {
      console.warn('Direct webhook POST note (handled in client):', e);
    }

    // Call local callback for instant app dispatch
    if (onOrderPlaced) {
      onOrderPlaced(officialOrder);
    }

    // Play cash register and hot alert sound
    soundEngine.playCashRegisterSound();
    soundEngine.playNewOrderSound();

    setIsConfirmed(true);
    setConfirmedOrderId(orderId);
    setIsSubmitting(false);

    const successMessage = language === 'tr' 
      ? `Harika! #${orderId} numaralı siparişiniz başarıyla alındı ve mutfağa iletildi. Bizi tercih ettiğiniz için teşekkürler!`
      : language === 'en'
      ? `Great! Your order #${orderId} has been successfully recorded and sent directly to the kitchen and cashier. Thank you for calling!`
      : `ألف شكر لك يا ${customerName}! تم تأكيد طلبك برقم #${orderId} بقيمة ${total} ₺ وإرساله فوراً لشاشة الكاشير والمطبخ مع نغمة التنبيه!`;

    setMessages(prev => [
      ...prev,
      { sender: 'ai', text: successMessage, time: new Date().toLocaleTimeString('ar-EG-u-nu-latn', { hour: '2-digit', minute: '2-digit' }) }
    ]);
    speakText(successMessage);
  };

  const formatTimer = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const calculatedTotal = extractedItems.reduce((acc, curr) => acc + (curr.qty * curr.price), 0);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[9999] bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 text-right dir-rtl animate-fadeIn font-cairo">
      <div className="bg-slate-900 border border-slate-700 w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        
        {/* 1. Realistic Phone Call Header */}
        <div className="bg-gradient-to-r from-emerald-950 via-slate-900 to-indigo-950 p-4 border-b border-slate-800 flex items-center justify-between text-white">
          <div className="flex items-center gap-3">
            <div className="relative">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-700 flex items-center justify-center text-white shadow-lg shadow-emerald-500/20">
                <PhoneCall className={`w-6 h-6 ${callState === 'connected' ? 'animate-bounce' : 'animate-pulse'}`} />
              </div>
              {callState === 'connected' && (
                <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-emerald-500 border-2 border-slate-900 animate-ping"></span>
              )}
            </div>

            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-black text-base text-white">
                  وكيل الرد الهاتفي الآلي (AI Voice Phone Agent)
                </h3>
                <span className="text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 px-2 py-0.5 rounded-full font-bold">
                  {language === 'tr' ? 'Türkçe 🇹🇷' : language === 'en' ? 'English 🇬🇧' : 'العربية 🇸🇦'}
                </span>
              </div>
              <p className="text-xs text-slate-400 font-mono mt-0.5 flex items-center gap-1.5">
                <span>📞 {aiPhone}</span>
                <span>•</span>
                <span>المطعم: <strong className="text-amber-400 font-bold">{restaurantName}</strong></span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="text-left font-mono">
              <div className="text-xs font-bold text-emerald-400 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
                <span>{callState === 'ringing' ? 'جاري الرنين...' : callState === 'connected' ? formatTimer(callDuration) : 'المكالمة منتهية'}</span>
              </div>
              <div className="text-[10px] text-slate-400">
                {callState === 'connected' ? 'متصل عبر Web Audio' : 'بانتظار الرد'}
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* 2. Visual Audio Waveform & Status */}
        <div className="bg-slate-950/90 px-4 py-3 border-b border-slate-800 flex items-center justify-between text-xs text-slate-300">
          <div className="flex items-center gap-2">
            {isAiSpeaking ? (
              <span className="inline-flex items-center gap-1.5 text-emerald-400 font-bold bg-emerald-950/60 px-2.5 py-1 rounded-full border border-emerald-700/50">
                <Volume2 className="w-4 h-4 animate-pulse" />
                <span>المساعد الصوتي يتحدث الآن... 🗣️</span>
              </span>
            ) : isListening ? (
              <span className="inline-flex items-center gap-1.5 text-indigo-400 font-bold bg-indigo-950/60 px-2.5 py-1 rounded-full border border-indigo-700/50">
                <Mic className="w-4 h-4 text-indigo-400 animate-pulse" />
                <span>الوكيل يستمع لك الآن (تكلّم بالمايك)... 🎙️</span>
              </span>
            ) : (
              <span className="text-slate-400 font-medium">جاهز لاستقبال كلام الزبون</span>
            )}
          </div>

          {/* Animated Audio Wave Simulator */}
          <div className="flex items-center gap-1 h-6">
            {[40, 75, 30, 90, 60, 100, 45, 80, 50, 70, 35].map((h, i) => (
              <div
                key={i}
                className={`w-1 rounded-full transition-all duration-200 ${
                  isAiSpeaking 
                    ? 'bg-emerald-400' 
                    : isListening 
                    ? 'bg-indigo-400' 
                    : 'bg-slate-700'
                }`}
                style={{
                  height: (isAiSpeaking || isListening) ? `${Math.max(15, (h * (Math.sin(i + callDuration) + 1.2)) / 2)}%` : '20%'
                }}
              />
            ))}
          </div>
        </div>

        {/* 3. Live Call Conversation & Transcription */}
        <div 
          ref={chatScrollRef}
          className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-900/60 text-xs min-h-[220px] max-h-[340px]"
        >
          {messages.map((m, idx) => (
            <div
              key={idx}
              className={`flex flex-col ${
                m.sender === 'user' 
                  ? 'items-end' 
                  : m.sender === 'system' 
                  ? 'items-center' 
                  : 'items-start'
              }`}
            >
              {m.sender === 'system' ? (
                <div className="bg-slate-800/80 text-slate-400 border border-slate-700/60 px-3 py-1 rounded-full text-[11px] font-mono">
                  {m.text}
                </div>
              ) : (
                <div
                  className={`max-w-[85%] rounded-2xl p-3.5 shadow-md ${
                    m.sender === 'user'
                      ? 'bg-indigo-600 text-white rounded-br-2xs'
                      : 'bg-slate-800 text-slate-100 border border-slate-700 rounded-bl-2xs'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3 mb-1 text-[10px] opacity-75">
                    <span className="font-bold flex items-center gap-1">
                      {m.sender === 'user' ? '👤 المتصل (الزبون)' : '🤖 المساعد الهاتفي الذكي'}
                    </span>
                    <span className="font-mono">{m.time}</span>
                  </div>
                  <p className="text-sm font-medium leading-relaxed whitespace-pre-wrap">{m.text}</p>
                </div>
              )}
            </div>
          ))}

          {isAiSpeaking && (
            <div className="flex items-center gap-2 text-emerald-400 text-xs font-bold animate-pulse">
              <span>🤖 المساعد الصوتي يقرأ الرد...</span>
            </div>
          )}
        </div>

        {/* 4. Live Order Basket & Customer Data Card */}
        {extractedItems.length > 0 && (
          <div className="bg-slate-950 p-3.5 border-t border-slate-800 text-white text-xs">
            <div className="flex items-center justify-between mb-2">
              <span className="font-black text-emerald-400 flex items-center gap-1.5">
                <ShoppingBag className="w-4 h-4" />
                <span>الأطباق المفهومة من المكالمة ({extractedItems.length}):</span>
              </span>
              <span className="font-mono text-base font-black text-amber-400">
                الإجمالي: {calculatedTotal} ₺
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto mb-2">
              {extractedItems.map((it, idx) => (
                <span
                  key={idx}
                  className="bg-slate-800 border border-slate-700 px-2.5 py-1 rounded-xl text-[11px] font-bold text-slate-200 flex items-center gap-1"
                >
                  <span className="text-amber-400 font-mono">x{it.qty}</span>
                  <span>{it.name}</span>
                  {it.notes && <span className="text-emerald-400 text-[10px]">({it.notes})</span>}
                  <span className="text-slate-400 font-mono text-[10px]">({it.price * it.qty} ₺)</span>
                </span>
              ))}
            </div>

            {/* Customer Details extracted */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] bg-slate-900/80 p-2 rounded-xl border border-slate-800">
              <div className="flex items-center gap-1 text-slate-300">
                <User className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                <span className="truncate">العميل: <strong className="text-white">{customerName}</strong></span>
              </div>
              <div className="flex items-center gap-1 text-slate-300">
                <Phone className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span className="truncate font-mono">{customerPhone}</span>
              </div>
              <div className="flex items-center gap-1 text-slate-300">
                <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span className="truncate">العنوان: <strong className="text-white">{deliveryAddress}</strong></span>
              </div>
            </div>
          </div>
        )}

        {/* 5. Quick Test Prompts (1-Click Simulation) */}
        <div className="bg-slate-900/90 px-4 py-2 border-t border-slate-800 flex items-center gap-2 overflow-x-auto text-[11px]">
          <span className="text-slate-400 shrink-0 font-bold">جمل تجربة سريعة:</span>
          <button
            type="button"
            onClick={() => handleUserSpeech('ألو مرحبا، بدي اطلب 2 شاورما دجاج سوبر بدون بصل وبطاطا عائلية')}
            className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 shrink-0 transition"
          >
            🍔 شاورما بدون بصل وبطاطا
          </button>
          <button
            type="button"
            onClick={() => handleUserSpeech('أريد طلب فطيرة بيادي باللحم الشقف مع 2 عيران وعنواني بالفاتح')}
            className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 shrink-0 transition"
          >
            🥙 بيادي مع 2 عيران
          </button>
          <button
            type="button"
            onClick={() => handleUserSpeech('نعم، تمام اعتمد الطلب وأرسله للمطعم')}
            className="px-2.5 py-1 rounded-lg bg-emerald-900/50 hover:bg-emerald-900 text-emerald-300 border border-emerald-700 shrink-0 font-bold transition"
          >
            ✅ تأكيد وإرسال الطلب
          </button>
        </div>

        {/* 6. Phone Controls Footer (Hang Up, Answer, Mic, Input) */}
        <div className="p-4 bg-slate-950 border-t border-slate-800 flex flex-col gap-3">
          {/* Manual Text Input (for browsers without mic permission) */}
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={manualInput}
              onChange={(e) => setManualInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && manualInput.trim()) {
                  handleUserSpeech(manualInput);
                  setManualInput('');
                }
              }}
              placeholder="تكلم بالمايك أو اكتب هنا كلام المتصل للتجربة..."
              className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
            />
            <button
              type="button"
              onClick={() => {
                if (manualInput.trim()) {
                  handleUserSpeech(manualInput);
                  setManualInput('');
                }
              }}
              className="px-3 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition flex items-center gap-1 cursor-pointer"
            >
              <span>إرسال</span>
              <Send className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Call Action Buttons */}
          <div className="flex items-center justify-between pt-1">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (isListening) stopListening();
                  else startListening();
                }}
                className={`p-3 rounded-2xl border transition flex items-center gap-2 cursor-pointer ${
                  isListening 
                    ? 'bg-indigo-600 border-indigo-500 text-white shadow-lg shadow-indigo-500/30 animate-pulse' 
                    : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
                }`}
                title="تفعيل / كتم المايك"
              >
                {isListening ? <Mic className="w-5 h-5 text-white" /> : <MicOff className="w-5 h-5 text-slate-400" />}
                <span className="text-xs font-bold">{isListening ? 'المايك شغال' : 'تشغيل المايك'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsSpeakerMuted(!isSpeakerMuted);
                  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
                }}
                className="p-3 rounded-2xl bg-slate-800 border border-slate-700 text-slate-300 hover:bg-slate-700 transition cursor-pointer"
                title="كتم صوت المساعد"
              >
                {isSpeakerMuted ? <VolumeX className="w-5 h-5 text-rose-400" /> : <Volume2 className="w-5 h-5 text-emerald-400" />}
              </button>
            </div>

            {/* Center: Main Call Button (Answer / End) */}
            <div className="flex items-center gap-2">
              {callState === 'ringing' ? (
                <button
                  type="button"
                  onClick={handleAnswerCall}
                  className="px-6 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-sm shadow-xl shadow-emerald-600/30 flex items-center gap-2 transition animate-bounce cursor-pointer"
                >
                  <Phone className="w-5 h-5" />
                  <span>رد على المكالمة 📞</span>
                </button>
              ) : callState === 'connected' ? (
                <>
                  {extractedItems.length > 0 && !isConfirmed && (
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={finalizeAndSubmitOrder}
                      className="px-5 py-3 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-xs shadow-lg shadow-emerald-600/20 flex items-center gap-1.5 transition cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>{isSubmitting ? 'جاري الإرسال...' : 'تأكيد وإرسال للكاشير والمطبخ 🚀'}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleEndCall}
                    className="px-5 py-3 rounded-2xl bg-rose-600 hover:bg-rose-500 text-white font-black text-xs shadow-lg shadow-rose-600/20 flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <PhoneOff className="w-4 h-4" />
                    <span>إنهاء المكالمة</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setCallState('ringing');
                    setCallDuration(0);
                    handleAnswerCall();
                  }}
                  className="px-5 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs shadow-lg transition flex items-center gap-2 cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>إعادة الاتصال والتجربة</span>
                </button>
              )}
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};
