import { ArrowUp, Github, Mail } from 'lucide-react';

const GITHUB_REPO_URL = 'https://github.com/RanBittu/Schedular';
const CONTACT_EMAIL = 'ritwikranjeet2021@gmail.com';

export function FooterLinks() {
  return (
    <nav className="lp-footer-links" aria-label="Footer">
      <a href={`mailto:${CONTACT_EMAIL}`} title={CONTACT_EMAIL}>
        <Mail size={15} aria-hidden="true" /> Contact Us
      </a>
      <a href={GITHUB_REPO_URL}>
        <Github size={15} aria-hidden="true" /> GitHub repository
      </a>
      <a href="/owner">Owner sign-in</a>
      <a href="#top">Back to top <ArrowUp size={14} aria-hidden="true" /></a>
    </nav>
  );
}
