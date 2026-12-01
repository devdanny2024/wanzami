import Link from "next/link";
import { Film, ShieldCheck, Library, BarChart3 } from "lucide-react";
import { Logo } from "./_components/kit";

export default function CreatorsPage() {
  return <div className="creator-landing">
    <header className="creator-public-header"><Link href="/" aria-label="Wanzami home"><Logo /></Link><span>Creator Hub</span><nav><Link href="/creators/login">Sign in</Link><Link className="creator-button primary" href="/creators/apply">Create an account</Link></nav></header>
    <main><section className="creator-hero"><img src="/stills/those-focking-nigerians-hero.webp" alt="A scene from Those Focking Nigerians" className="creator-hero-image" /><div className="creator-hero-shade" /><div className="creator-hero-copy"><p className="creator-kicker">For the people behind the stories</p><h1>Your story.<br />Its next audience.</h1><p>Bring your film to Wanzami. A home for Nigerian stories, and the filmmakers who tell them.</p><div className="creator-hero-actions"><Link className="creator-button primary" href="/creators/apply">Bring your film to Wanzami</Link><Link className="creator-button secondary" href="/creators/login">Open my Creator Hub</Link></div><p className="creator-caption">Already registered? Sign in to continue your submission.</p></div><div className="creator-film-credit">From the Wanzami catalogue · Those Focking Nigerians</div></section>
    <section className="creator-section"><div className="creator-section-heading"><p className="creator-kicker">From your first upload to release</p><h2>A clear path to the screen.</h2><p>Your account gets you into the Hub. Each film goes through its own review before it reaches viewers.</p></div><div className="creator-flow">{[
      { icon: Film, title: "Make it yours", copy: "Create your account, complete your profile and add your film’s details, master file and artwork." },
      { icon: ShieldCheck, title: "Complete Film KYC", copy: "Declare your rights and attach copyright or distribution evidence for that film. Your documents are available to authorized reviewers." },
      { icon: Library, title: "Review & placement", copy: "The Wanzami team reviews your film, checks the evidence and selects its languages, genres and editorial collections." },
      { icon: BarChart3, title: "Prepare for release", copy: "Approved films enter video processing. The team checks readiness before publishing, and your Hub tracks the status." },
    ].map(item => <article key={item.title}><item.icon size={25} /><h3>{item.title}</h3><p>{item.copy}</p></article>)}</div></section>
    <section className="creator-section creator-preparation"><div><p className="creator-kicker">Before you submit</p><h2>Have your film ready.</h2><p>You can save a draft and come back. Registration does not automatically approve or publish a film.</p></div><ul><li>A title, synopsis, spoken language and genres</li><li>A completed master video upload and film artwork</li><li>A signed rights declaration in your name</li><li>Copyright or distribution rights evidence</li></ul></section>
    <section className="creator-section creator-final"><p className="creator-kicker">Made here. Seen everywhere.</p><h2>Make room for your story.</h2><Link href="/creators/apply" className="creator-button primary">Create your creator account</Link></section></main><footer className="creator-footer"><Logo /><p>© {new Date().getFullYear()} Wanzami. All rights reserved.</p><Link href="/creators/login">Creator sign in</Link></footer>
  </div>;
}
