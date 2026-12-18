import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowUp, BookOpen, MessageCircle, X } from "lucide-react";
import { apiRequest } from "../api/client";
import "./workspace-help.css";

type Answer = {
  answer: string;
  sources: { id: string; title: string; excerpt: string }[];
};

const starters = ["How do I upload a PDF?", "What does SHAP explain?", "When does retraining run?"];

export function WorkspaceHelp() {
  const [open, setOpen] = useState(false);
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<{ question: string; reply?: Answer; failed?: boolean }[]>([]);
  const [loading, setLoading] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const launcher = useRef<HTMLButtonElement>(null);
  const transcript = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) input.current?.focus();
  }, [open]);

  useEffect(() => {
    const area = transcript.current;
    if (area) area.scrollTop = area.scrollHeight;
  }, [messages, open, loading]);

  function close() {
    setOpen(false);
    launcher.current?.focus();
  }

  async function ask(value: string) {
    const text = value.trim();
    if (loading || text.length < 3) return;
    input.current?.focus();
    setQuestion("");
    setLoading(true);
    setMessages(history => [...history, { question: text }]);
    try {
      const reply = await apiRequest<Answer>("/api/v1/help/chat", {
        method: "POST", body: JSON.stringify({ question: text }),
      });
      setMessages(history => [...history.slice(0, -1), { question: text, reply }]);
    } catch {
      setMessages(history => [...history.slice(0, -1), { question: text, failed: true }]);
    } finally {
      setLoading(false);
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    void ask(question);
  }

  return (
    <div className="workspace-help">
      {open && (
        <section id="workspace-help-panel" className="workspace-help-panel" role="dialog"
          aria-labelledby="workspace-help-title" onKeyDown={event => { if (event.key === "Escape") close(); }}>
          <header>
            <span className="workspace-help-icon"><BookOpen size={20} /></span>
            <div><h2 id="workspace-help-title">Lumera guide</h2><p>Ask about using the workspace. Leave out patient details.</p></div>
            <button type="button" className="btn" aria-label="Close Lumera guide" onClick={close}><X size={17} /></button>
          </header>
          <div className="workspace-help-transcript" ref={transcript} role="log" aria-label="Conversation">
            {messages.length === 0 && <div className="workspace-help-starters">
              {starters.map(text => <button key={text} type="button" className="btn" onClick={() => void ask(text)}>{text}</button>)}
            </div>}
            {messages.map(({ question: text, reply, failed }, index) => (
              <div key={index} className="workspace-help-exchange">
                <p className="workspace-help-question">{text}</p>
                {failed && <p role="alert">The guide couldn’t answer right now. Try sending your question again.</p>}
                {reply && <>
                  <p className="workspace-help-answer">{reply.answer}</p>
                  {reply.sources.map(source => <details key={source.id}>
                    <summary>{source.title}</summary><p>{source.excerpt}</p>
                  </details>)}
                </>}
              </div>
            ))}
            {loading && <p className="workspace-help-loading">Looking in the guide…</p>}
          </div>
          <form onSubmit={submit}>
            <input ref={input} className="input" aria-label="Ask a question" placeholder="Ask about Lumera" value={question}
              maxLength={500} onChange={event => setQuestion(event.target.value)} />
            <button type="submit" className="btn btn-primary" aria-label="Send question" disabled={loading || question.trim().length < 3}>
              <ArrowUp size={18} />
            </button>
          </form>
        </section>
      )}
      <button ref={launcher} type="button" className="btn workspace-help-toggle" aria-expanded={open}
        aria-controls={open ? "workspace-help-panel" : undefined} onClick={() => open ? close() : setOpen(true)}>
        <MessageCircle size={18} /> <span>Lumera guide</span>
      </button>
    </div>
  );
}
