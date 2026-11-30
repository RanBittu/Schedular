import { Github, Mail } from 'lucide-react';

const GITHUB_REPO_URL = 'https://github.com/RanBittu/Schedular';
const CONTACT_EMAIL = 'ritwikranjeet2021@gmail.com';

export function FooterLinks() {
  return <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
    <a className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[#ccd5ae66] px-3 hover:bg-[#ccd5ae22] focus-visible:outline focus-visible:outline-2" href={`mailto:${CONTACT_EMAIL}`} title={CONTACT_EMAIL}>
      <Mail size={15} aria-hidden="true" className="shrink-0" /> Contact Us
    </a>
    <a className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[#ccd5ae66] px-3 hover:bg-[#ccd5ae22] focus-visible:outline focus-visible:outline-2" href={GITHUB_REPO_URL}>
      <Github size={15} aria-hidden="true" /> GitHub repository
    </a>
  </div>;
}
