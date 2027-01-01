import React, { useState, useRef, useEffect } from 'react';
import { Bot, X, Send, Sparkles, MessageCircle } from 'lucide-react';

interface ChatMessage {
    id: number;
    sender: 'bot' | 'user';
    text: string;
}

const QUICK_TOPICS = [
    'How do I clock in & track OJT hours?',
    'What are the shift & late rules?',
    'How do Weekly Journals work?',
    'What documents do I need to submit?',
    'How do I register an intern account?',
];

const getSmartReply = (input: string): string => {
    const q = input.toLowerCase();
    if (q.includes('clock') || q.includes('shift') || q.includes('late') || q.includes('time') || q.includes('attendance') || q.includes('grace')) {
        return 'Standard OJT shift starts at 7:30 AM with a 30-minute grace allowance (7:30 AM – 8:00 AM is marked Present). Clock-ins from 8:01 AM onward are tagged Late, and shifts run until 5:00 PM (with an optional overtime extension up to 6:30 PM). You can also print your official Form 48 DTR right from your Student Dashboard.';
    }
    if (q.includes('journal') || q.includes('weekly') || q.includes('report')) {
        return 'Every week, open "Weekly Journal" in the Student Portal to submit your tasks completed, technical skills learned, challenges/solutions, and next week’s plan. Your coordinator reviews it, leaves sign-off remarks, and awards a 1–5 star rating.';
    }
    if (q.includes('document') || q.includes('moa') || q.includes('waiver') || q.includes('medical') || q.includes('submit') || q.includes('vault')) {
        return 'In the "Submissions" Document Vault, you’ll see an Academic Practicum Checklist covering Endorsement Letter, MOA, Parent Waiver, Medical Clearance, COR, Final Portfolio, and Resume. You can preview uploaded PDFs/images inline and re-upload if a mentor requests revisions.';
    }
    if (q.includes('register') || q.includes('sign up') || q.includes('account') || q.includes('login') || q.includes('password')) {
        return 'Click "Get Started" or "Sign In" at the top of this page, choose Student Portal (or Admin Portal with a valid Admin Reference Code), and verify your email via the 6-digit OTP. Forgot your password? Use "Forgot Password" on the login screen for OTP or coordinator reset.';
    }
    if (q.includes('certificate') || q.includes('grade') || q.includes('evaluation')) {
        return 'Coordinators record Midterm and Final rubric evaluations (Professionalism, Technical Skills, Punctuality, Communication). Once you complete 100% of your required OJT hours, your official Certificate of Completion and Final Grade Sheet unlock automatically under "My Evaluations"!';
    }
    if (q.includes('admin') || q.includes('mentor') || q.includes('coordinator')) {
        return 'Admins and OJT Coordinators have a full Command Desk with real-time attendance & at-risk analytics, direct intern enrollment, document review with inline preview, manual attendance logs, rubric scorecards, audit trails, and CSV exports.';
    }
    return 'I can help you with MentorLog shift & grace-period rules, OJT hours & Form 48 DTRs, Weekly Accomplishment Journals, the Document Vault checklist, Midterm/Final Evaluations, or account registration. Try picking one of the quick questions below!';
};

export const LandingAssistantWidget: React.FC = () => {
    const [isOpen, setIsOpen] = useState(false);
    const [input, setInput] = useState('');
    const [messages, setMessages] = useState<ChatMessage[]>([
        {
            id: 1,
            sender: 'bot',
            text: 'Hi there! I’m the MentorLog Assistant. Ask me anything about OJT attendance, hours tracking, weekly journals, or getting started.',
        },
    ]);
    const listEndRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages, isOpen]);

    const sendMessage = (text: string) => {
        const trimmed = text.trim();
        if (!trimmed) return;
        const userMsg: ChatMessage = { id: Date.now(), sender: 'user', text: trimmed };
        const botMsg: ChatMessage = { id: Date.now() + 1, sender: 'bot', text: getSmartReply(trimmed) };
        setMessages((prev) => [...prev, userMsg, botMsg]);
        setInput('');
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        sendMessage(input);
    };

    return (
        <div className="fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-50 flex flex-col items-end gap-3">
            {isOpen && (
                <div role="dialog" aria-label="MentorLog Assistant" className="ml-modal-enter w-[340px] sm:w-[375px] max-w-[calc(100vw-2rem)] bg-white border border-slate-200/90 rounded-2xl shadow-2xl overflow-hidden flex flex-col">
                    {/* Header */}
                    <div className="bg-[#134E4A] text-white px-4 py-3.5 flex items-center justify-between">
                        <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center">
                                <Bot className="w-4.5 h-4.5 text-teal-200" />
                            </div>
                            <div>
                                <div className="flex items-center gap-1.5">
                                    <h4 className="text-xs font-extrabold tracking-tight">MentorLog Assistant</h4>
                                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-teal-500/30 text-[9px] font-bold text-teal-100">
                                        <Sparkles className="w-2.5 h-2.5" /> Live Guide
                                    </span>
                                </div>
                                <p className="text-[10px] text-teal-100/80">Instant OJT portal help &amp; FAQ</p>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={() => setIsOpen(false)}
                            className="p-1.5 rounded-lg text-teal-100 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                            aria-label="Close assistant"
                        >
                            <X className="w-4 h-4" />
                        </button>
                    </div>

                    {/* Messages */}
                    <div className="h-72 overflow-y-auto p-3.5 space-y-3 bg-[#F6F8FB]">
                        {messages.map((m) => (
                            <div key={m.id} className={`flex ${m.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
                                <div
                                    className={`max-w-[85%] px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed shadow-2xs ${
                                        m.sender === 'user'
                                            ? 'bg-[#0F766E] text-white rounded-br-sm'
                                            : 'bg-white text-slate-700 border border-slate-200/80 rounded-bl-sm'
                                    }`}
                                >
                                    {m.text}
                                </div>
                            </div>
                        ))}
                        <div ref={listEndRef} />
                    </div>

                    {/* Quick Topic Pills */}
                    <div className="px-3 py-2 bg-white border-t border-slate-100 flex flex-wrap gap-1.5">
                        {QUICK_TOPICS.slice(0, 3).map((topic) => (
                            <button
                                key={topic}
                                type="button"
                                onClick={() => sendMessage(topic)}
                                className="px-2.5 py-1 rounded-full bg-teal-50 hover:bg-teal-100 text-[#0F766E] border border-teal-200/80 text-[10px] font-semibold transition-colors cursor-pointer truncate max-w-full"
                            >
                                {topic}
                            </button>
                        ))}
                    </div>

                    {/* Input */}
                    <form onSubmit={handleSubmit} className="p-2.5 bg-white border-t border-slate-100 flex items-center gap-2">
                        <input
                            type="text"
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            placeholder="Ask about shift rules, DTR, journals..."
                            className="flex-1 bg-[#F6F8FB] border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#0F766E] focus:bg-white"
                        />
                        <button
                            type="submit"
                            className="p-2 rounded-xl bg-[#0F766E] hover:bg-[#134E4A] text-white transition-colors shadow-xs cursor-pointer"
                            aria-label="Send question"
                        >
                            <Send className="w-3.5 h-3.5" />
                        </button>
                    </form>
                </div>
            )}

            <button
                type="button"
                onClick={() => setIsOpen((prev) => !prev)}
                className={`group inline-flex items-center gap-2.5 px-4 sm:px-5 py-3 rounded-full text-xs font-bold transition-all cursor-pointer active:scale-95 ${
                    isOpen
                        ? 'bg-[#115E59] hover:bg-[#0F4C46] text-white shadow-lg shadow-teal-900/25'
                        : 'bg-white hover:bg-teal-50 text-slate-800 border border-slate-200/90 hover:border-teal-300 shadow-[0_10px_28px_-6px_rgba(15,23,42,0.16)]'
                }`}
            >
                {isOpen ? (
                    <X className="w-4 h-4" />
                ) : (
                    <MessageCircle className="w-4 h-4 text-[#0F766E]" />
                )}
                <span>{isOpen ? 'Close Guide' : 'Chat With Us'}</span>
            </button>
        </div>
    );
};
