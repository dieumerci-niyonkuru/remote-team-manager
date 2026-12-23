// About RemoTeam: who builds it, why, and what it does today. The numbers
// on this page are counted from the product itself.
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, Brain, Code, Globe, Heart, Layers, Mail, MapPin, Phone, Plug,
  Rocket, Shield, Sparkles, TrendingUp, Users, Zap,
} from 'lucide-react';
import { MARKETING_SHARED_STYLES } from '../styles/marketingShared';

const LinkedinIcon = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor"><path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/></svg>
);
const XIcon = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>
);
const GithubIcon = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"/></svg>
);
const InstagramIcon = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor"><path d="M7.0301.084c-1.2768.0602-2.1487.264-2.911.5634-.7888.3075-1.4575.72-2.1228 1.3877-.6652.6677-1.075 1.3368-1.3802 2.127-.2954.7638-.4956 1.6365-.552 2.914-.0564 1.2775-.0689 1.6882-.0626 4.947.0062 3.2586.0206 3.6671.0825 4.9473.061 1.2765.264 2.1482.5635 2.9107.308.7889.72 1.4573 1.388 2.1228.6679.6655 1.3365 1.0743 2.1285 1.38.7632.295 1.6361.4961 2.9134.552 1.2773.056 1.6884.069 4.9462.0627 3.2578-.0062 3.668-.0207 4.9478-.0814 1.28-.0607 2.147-.2652 2.9098-.5633.7889-.3086 1.4578-.72 2.1228-1.3881.665-.6682 1.0745-1.3378 1.3795-2.1284.2957-.7632.4966-1.636.552-2.9124.056-1.2809.0692-1.6898.063-4.948-.0063-3.2583-.021-3.6668-.0817-4.9465-.0607-1.2797-.264-2.1487-.5633-2.9117-.3084-.7889-.72-1.4568-1.3876-2.1228C21.2982 1.33 20.628.9208 19.8378.6165 19.074.321 18.2017.1197 16.9244.0645 15.6471.0093 15.236-.005 11.977.0014 8.718.0076 8.31.0215 7.0301.0839m.1402 21.6932c-1.17-.0509-1.8053-.2453-2.2287-.408-.5606-.216-.96-.4771-1.3819-.895-.422-.4178-.6811-.8186-.9-1.378-.1644-.4234-.3624-1.058-.4171-2.228-.0595-1.2645-.072-1.6442-.079-4.848-.007-3.2037.0053-3.583.0607-4.848.05-1.169.2456-1.805.408-2.2282.216-.5613.4762-.96.895-1.3816.4188-.4217.8184-.6814 1.3783-.9003.423-.1651 1.0575-.3614 2.227-.4171 1.2655-.06 1.6447-.072 4.848-.079 3.2033-.007 3.5835.005 4.8495.0608 1.169.0508 1.8053.2445 2.228.408.5608.216.96.4754 1.3816.895.4217.4194.6816.8176.9005 1.3787.1653.4217.3617 1.056.4169 2.2263.0602 1.2655.0739 1.645.0796 4.848.0058 3.203-.0055 3.5834-.061 4.848-.051 1.17-.245 1.8055-.408 2.2294-.216.5604-.4763.96-.8954 1.3814-.419.4215-.8181.6811-1.3783.9-.4224.1649-1.0577.3617-2.2262.4174-1.2656.0595-1.6448.072-4.8493.079-3.2045.007-3.5825-.006-4.848-.0608M16.953 5.5864A1.44 1.44 0 1 0 18.39 4.144a1.44 1.44 0 0 0-1.437 1.4424M5.8385 12.012c.0067 3.4032 2.7706 6.1557 6.173 6.1493 3.4026-.0065 6.157-2.7701 6.1506-6.1733-.0065-3.4032-2.771-6.1565-6.174-6.1498-3.403.0067-6.156 2.771-6.1496 6.1738M8 12.0077a4 4 0 1 1 4.008 3.9921A3.9996 3.9996 0 0 1 8 12.0077"/></svg>
);
const FacebookIcon = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor"><path d="M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a8.68 8.68 0 0 1 1.141.195v3.325a8.623 8.623 0 0 0-.653-.036 26.805 26.805 0 0 0-.733-.009c-.707 0-1.259.096-1.675.309a1.686 1.686 0 0 0-.679.622c-.258.42-.374.995-.374 1.752v1.297h3.919l-.386 2.103-.287 1.564h-3.246v8.245C19.396 23.238 24 18.179 24 12.044c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.628 3.874 10.35 9.101 11.647Z"/></svg>
);
const YoutubeIcon = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor"><path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/></svg>
);
const DiscordIcon = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor"><path d="M20.317 4.3698a19.7913 19.7913 0 00-4.8851-1.5152.0741.0741 0 00-.0785.0371c-.211.3753-.4447.8648-.6083 1.2495-1.8447-.2762-3.68-.2762-5.4868 0-.1636-.3933-.4058-.8742-.6177-1.2495a.077.077 0 00-.0785-.037 19.7363 19.7363 0 00-4.8852 1.515.0699.0699 0 00-.0321.0277C.5334 9.0458-.319 13.5799.0992 18.0578a.0824.0824 0 00.0312.0561c2.0528 1.5076 4.0413 2.4228 5.9929 3.0294a.0777.0777 0 00.0842-.0276c.4616-.6304.8731-1.2952 1.226-1.9942a.076.076 0 00-.0416-.1057c-.6528-.2476-1.2743-.5495-1.8722-.8923a.077.077 0 01-.0076-.1277c.1258-.0943.2517-.1923.3718-.2914a.0743.0743 0 01.0776-.0105c3.9278 1.7933 8.18 1.7933 12.0614 0a.0739.0739 0 01.0785.0095c.1202.099.246.1981.3728.2924a.077.077 0 01-.0066.1276 12.2986 12.2986 0 01-1.873.8914.0766.0766 0 00-.0407.1067c.3604.698.7719 1.3628 1.225 1.9932a.076.076 0 00.0842.0286c1.961-.6067 3.9495-1.5219 6.0023-3.0294a.077.077 0 00.0313-.0552c.5004-5.177-.8382-9.6739-3.5485-13.6604a.061.061 0 00-.0312-.0286zM8.02 15.3312c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9555-2.4189 2.157-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.9555 2.4189-2.1569 2.4189zm7.9748 0c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9554-2.4189 2.1569-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.946 2.4189-2.1568 2.4189Z"/></svg>
);
const TelegramIcon = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor"><path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/></svg>
);
const WhatsappIcon = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/></svg>
);
const RedditIcon = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor"><path d="M12 0C5.373 0 0 5.373 0 12c0 3.314 1.343 6.314 3.515 8.485l-2.286 2.286C.775 23.225 1.097 24 1.738 24H12c6.627 0 12-5.373 12-12S18.627 0 12 0Zm4.388 3.199c1.104 0 1.999.895 1.999 1.999 0 1.105-.895 2-1.999 2-.946 0-1.739-.657-1.947-1.539v.002c-1.147.162-2.032 1.15-2.032 2.341v.007c1.776.067 3.4.567 4.686 1.363.473-.363 1.064-.58 1.707-.58 1.547 0 2.802 1.254 2.802 2.802 0 1.117-.655 2.081-1.601 2.531-.088 3.256-3.637 5.876-7.997 5.876-4.361 0-7.905-2.617-7.998-5.87-.954-.447-1.614-1.415-1.614-2.538 0-1.548 1.255-2.802 2.803-2.802.645 0 1.239.218 1.712.585 1.275-.79 2.881-1.291 4.64-1.365v-.01c0-1.663 1.263-3.034 2.88-3.207.188-.911.993-1.595 1.959-1.595Zm-8.085 8.376c-.784 0-1.459.78-1.506 1.797-.047 1.016.64 1.429 1.426 1.429.786 0 1.371-.369 1.418-1.385.047-1.017-.553-1.841-1.338-1.841Zm7.406 0c-.786 0-1.385.824-1.338 1.841.047 1.017.634 1.385 1.418 1.385.785 0 1.473-.413 1.426-1.429-.046-1.017-.721-1.797-1.506-1.797Zm-3.703 4.013c-.974 0-1.907.048-2.77.135-.147.015-.241.168-.183.305.483 1.154 1.622 1.964 2.953 1.964 1.33 0 2.47-.81 2.953-1.964.057-.137-.037-.29-.184-.305-.863-.087-1.795-.135-2.769-.135Z"/></svg>
);
const TiktokIcon = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor"><path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z"/></svg>
);
const ThreadsIcon = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor"><path d="M18.263 11.097c-.03-3.486-1.92-5.586-5.111-5.586-2.13 0-3.922.963-4.863 2.499l2.062 1.438c.535-.843 1.272-1.543 2.628-1.543 1.528 0 2.318.85 2.544 2.431a15 15 0 0 0-2.236-.173c-4.125 0-6.068 1.867-6.068 4.336s1.943 3.99 4.804 3.99c3.139 0 5.013-2.115 5.781-4.735.798.361 1.348 1.204 1.348 2.47 0 3.387-3.907 5.232-7.22 5.232-4.885 0-8.077-3.207-8.077-8.424 0-6.392 4.223-10.487 9.9-10.487 3.808 0 5.69 1.671 6.97 3.914l2.108-1.475C21.44 2.078 18.331 0 13.663 0 6.227 0 1.168 5.277 1.168 12.934c0 7 4.953 11.066 10.856 11.066 4.878 0 9.809-2.846 9.809-7.716 0-2.545-1.46-4.231-3.569-5.187m-6.33 4.855c-1.077 0-2.026-.512-2.026-1.453 0-1.483 1.822-1.934 3.606-1.934.678 0 1.34.045 1.927.173-.422 1.927-1.671 3.215-3.508 3.214Z"/></svg>
);

const BRAND_ICON = {
  linkedin: LinkedinIcon, x: XIcon, github: GithubIcon, instagram: InstagramIcon,
  facebook: FacebookIcon, youtube: YoutubeIcon, discord: DiscordIcon, telegram: TelegramIcon,
  whatsapp: WhatsappIcon, reddit: RedditIcon, tiktok: TiktokIcon, threads: ThreadsIcon,
  email: Mail, phone: Phone, globe: Globe,
};

// Counted from the product: the sidebar's tools, the Integrations page, the
// language menu and the region menu.
const STATS = [
  { number: '47', label: 'tools in one workspace', sub: 'Chat, projects, HR, hiring, time and more', icon: Layers },
  { number: '6', label: 'integrations', sub: 'Slack, GitHub, Notion, Google Drive, email and webhooks', icon: Plug },
  { number: '21', label: 'languages', sub: 'English, French and Kinyarwanda built in, the rest by Google Translate', icon: Globe },
  { number: '26', label: 'regions', sub: 'Pick yours from the region menu', icon: MapPin },
];

const LEADERS = [
  {
    name: 'Dieu Merci Niyonkuru', first: 'Dieu Merci', initials: 'DN', photo: '/founder.jpg',
    role: 'Founder & CEO of RemoTeam',
    bio: 'Software engineer and entrepreneur passionate about building tools that make remote teams more productive.',
    links: [
      { label: 'LinkedIn', icon: 'linkedin', href: 'https://www.linkedin.com/in/dieu-merci-niyonkuru-7725b1363/' },
      { label: 'X', icon: 'x', href: 'https://x.com/dieumercin21' },
      { label: 'GitHub', icon: 'github', href: 'https://github.com/dieumerci-niyonkuru' },
      { label: 'Email', icon: 'email', href: 'mailto:dieumercin21@gmail.com' },
      { label: 'Phone', icon: 'phone', href: 'tel:+250793516483' },
    ],
  },
  {
    name: 'BERWA KAYITARE Kellia', first: 'Kellia', initials: 'BK', photo: '/kellia.png',
    role: 'Co-Founder & Product Designer',
    bio: 'Creative product designer with a keen eye for detail and a passion for user-centered design.',
    links: [
      { label: 'LinkedIn', icon: 'linkedin' },
      { label: 'X', icon: 'x' },
      { label: 'GitHub', icon: 'github' },
      { label: 'Email', icon: 'email', href: 'mailto:berwakellia22@gmail.com' },
      { label: 'Phone', icon: 'phone', href: 'tel:+250791888161' },
    ],
  },
];

const STORY = [
  { step: 'The problem', text: 'RemoTeam Manager started from a simple frustration: managing a distributed team meant juggling a dozen different tools — one for tasks, another for chat, a separate one for docs, and yet another for video calls. Context was constantly lost between apps, and nothing felt connected.' },
  { step: 'The idea', text: 'We set out to build a single workspace where projects, communication, and goals live together — so teams can focus on shipping great work instead of switching between tabs.' },
  { step: 'Today', text: 'Today, RemoTeam Manager is an open-source platform that combines project management, real-time chat, Kanban boards, knowledge base, OKR tracking, HR management, calendar, file sharing, automations, and AI-powered insights into one cohesive experience.' },
];

const VALUES = [
  { icon: Users, title: 'Team First', desc: 'Remote teams deserve world-class tools. Everything we build starts with the question: does this make teamwork better?' },
  { icon: Zap, title: 'Speed & Reliability', desc: 'Your team cannot afford downtime. We obsess over performance, uptime, and instant responsiveness.' },
  { icon: Shield, title: 'Privacy & Security', desc: 'Your workspace data is yours. We don\'t sell it, show ads, or use it to train AI models.' },
  { icon: Globe, title: 'Built for Everyone', desc: 'Choose from 21 languages across 26 regions. Great tools should cross language barriers.' },
  { icon: Heart, title: 'Open Source', desc: 'Transparency is a feature, not a bug. Our codebase is open for inspection, contribution, and customization.' },
  { icon: Brain, title: 'AI-Powered', desc: 'Intelligent insights, smart suggestions, and automated workflows powered by cutting-edge AI.' },
];

const MILESTONES = [
  { year: '2024', title: 'Idea Born', desc: 'The frustration of juggling 12 tools sparked the idea for a unified platform', icon: Sparkles },
  { year: '2024', title: 'First Prototype', desc: 'Built the core: tasks, projects, and real-time chat in one place', icon: Code },
  { year: '2025', title: 'AI Integration', desc: 'Added AI-powered insights, smart suggestions, and automated workflows', icon: Brain },
  { year: '2025', title: 'Full Platform', desc: 'Calendar, OKR, HR, Files, Wiki, Automations — a complete workspace', icon: Rocket },
  { year: '2025', title: 'Open Source', desc: 'Made the entire platform open source for the community', icon: Heart },
  { year: '2026', title: 'Growing Fast', desc: 'Continuous improvements driven by user feedback and community contributions', icon: TrendingUp },
];

// Places you can reach us today, then the ones that aren't set up yet.
const LIVE_LINKS = [
  { name: 'LinkedIn', desc: 'Professional network', url: 'https://www.linkedin.com/in/dieu-merci-niyonkuru-7725b1363/', icon: 'linkedin' },
  { name: 'GitHub', desc: 'Open-source projects', url: 'https://github.com/dieumerci-niyonkuru', icon: 'github' },
  { name: 'X', desc: 'News and updates', url: 'https://x.com/dieumercin21', icon: 'x' },
  { name: 'Email', desc: 'Get in touch with our team directly', url: 'mailto:dieumercin21@gmail.com', icon: 'email' },
  { name: 'Phone', desc: 'Call us for support or inquiries', url: 'tel:+250793516483', icon: 'phone' },
  { name: 'Website', desc: 'Visit remoteam.app for the full experience', url: '/', icon: 'globe' },
];
const SOON_LINKS = [
  { name: 'Instagram', icon: 'instagram' }, { name: 'Facebook', icon: 'facebook' }, { name: 'YouTube', icon: 'youtube' },
  { name: 'Discord', icon: 'discord' }, { name: 'Telegram', icon: 'telegram' }, { name: 'WhatsApp', icon: 'whatsapp' },
  { name: 'Reddit', icon: 'reddit' }, { name: 'TikTok', icon: 'tiktok' }, { name: 'Threads', icon: 'threads' },
];

// Fades a block in the first time it scrolls into view. People who ask
// for less motion, and printed pages, see everything straight away.
function Reveal({ as: Tag = 'div', className = '', delay = 0, children, ...rest }) {
  const ref = useRef(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    if (typeof IntersectionObserver === 'undefined') { setShown(true); return undefined; }
    const obs = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setShown(true); obs.disconnect(); }
    }, { threshold: 0.12 });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  return (
    <Tag ref={ref} className={`ab-reveal${shown ? ' is-in' : ''}${className ? ` ${className}` : ''}`}
      style={delay ? { transitionDelay: `${delay}s` } : undefined} {...rest}>
      {children}
    </Tag>
  );
}

function linkLabel(person, link) {
  if (link.icon === 'email') return `Email ${person.first}`;
  if (link.icon === 'phone') return `Call ${person.first}`;
  return `${person.first} on ${link.label}`;
}

function Heading({ title, sub }) {
  return (
    <div className="dash-heading-wrap">
      <h2 className="dash-heading"><span className="dash-line" />{title}<span className="dash-line" /></h2>
      {sub && <p className="dash-heading-sub">{sub}</p>}
    </div>
  );
}

export default function About() {
  useEffect(() => { document.title = 'About | RemoTeam'; }, []);

  return (
    <div className="ab-root">
      <style>{MARKETING_SHARED_STYLES + styles}</style>

      <section className="ab-hero">
        <div className="site-wrap ab-hero-inner">
          <div className="fp-eyebrow">The People Behind RemoTeam</div>
          <h1 className="ab-title">Building the <span>Future</span> of Remote Work.</h1>
          <p className="ab-lead">
            Meet the passionate minds behind RemoTeam — a team driven by technology, innovation, and a shared
            vision to make remote collaboration simpler, smarter, and more productive.
          </p>
          <div className="fp-cta-row">
            <Link to="/register" className="fp-cta-primary">Open RemoTeam free <ArrowRight size={15} aria-hidden="true" /></Link>
            <Link to="/contact" className="fp-cta-secondary"><Mail size={15} aria-hidden="true" /> Talk to us</Link>
          </div>
          <ul className="ab-stats" data-about-stats aria-label="RemoTeam in numbers">
            {STATS.map(s => (
              <li key={s.label} className="ab-stat">
                <span className="ab-stat-icon" aria-hidden="true"><s.icon size={18} /></span>
                <span className="ab-stat-num">{s.number}</span>
                <span className="ab-stat-label">{s.label}</span>
                <span className="ab-stat-sub">{s.sub}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="ab-section">
        <div className="site-wrap">
          <Heading title="Leadership" sub="The founders who started RemoTeam in Rwanda" />
          <div className="ab-leaders">
            {LEADERS.map((p, i) => (
              <Reveal key={p.name} className="ab-leader" delay={i * 0.08} data-about-leader>
                <div className="ab-leader-photo">
                  <span aria-hidden="true">{p.initials}</span>
                  <img src={p.photo} alt={p.name} onError={e => { e.currentTarget.style.display = 'none'; }} />
                </div>
                <div className="ab-leader-info">
                  <h3>{p.name}</h3>
                  <span className="ab-leader-role">{p.role}</span>
                  <p>{p.bio}</p>
                  <div className="ab-leader-links">
                    {p.links.map(l => {
                      const I = BRAND_ICON[l.icon];
                      if (!l.href) {
                        return (
                          <span key={l.label} className="is-pending" role="img" title={`${l.label}: link coming soon`} aria-label={`${l.label}: link coming soon`}>
                            <I size={15} />
                          </span>
                        );
                      }
                      const external = l.href.startsWith('http');
                      return (
                        <a key={l.label} href={l.href} target={external ? '_blank' : undefined} rel={external ? 'noopener noreferrer' : undefined}
                          title={l.label} aria-label={linkLabel(p, l)}>
                          <I size={15} />
                        </a>
                      );
                    })}
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="ab-section ab-alt">
        <div className="site-wrap">
          <Heading title="Who We Are" sub="Built for distributed teams, from Rwanda" />
          <Reveal className="ab-card ab-prose ab-prose-cols">
            <p>
              RemoTeam is a platform built to help distributed teams access all the tools they need for collaboration,
              productivity, and growth — both individually and as an organization.
            </p>
            <p>
              RemoTeam was born in Rwanda from the belief that great teamwork should not depend on physical proximity.
              We set out to build an all-in-one workspace that brings projects, communication, HR, and business operations
              together — so teams can focus on what matters most: doing meaningful work.
            </p>
            <p>
              This platform was created to support remote-first teams and organizations around the world in
              building stronger cultures, shipping faster, and empowering every team member to do their best work
              from anywhere.
            </p>
            <p>
              RemoTeam focuses on tools that are intuitive, powerful, and human — helping teams stay connected,
              aligned, and productive no matter where they are.
            </p>
          </Reveal>
          <div className="ab-two">
            <Reveal className="ab-card ab-prose">
              <h3>Our <span>responsibilities</span></h3>
              <p>
                We are building RemoTeam to ensure that the key to empowering distributed teams is the belief
                that people everywhere have the potential to do great things. Through this platform, our mission
                is to give teams access to world-class tools and workflows that help them collaborate, communicate,
                and grow together.
              </p>
              <p>
                We want teams to believe that distance is never a barrier — that with the right tools,
                any group of people can build something extraordinary, no matter where they are located.
              </p>
            </Reveal>
            <Reveal className="ab-card ab-prose" delay={0.08}>
              <h3>Our <span>goals</span></h3>
              <p>
                Empowering teams by providing 47 built-in tools for project management, communication,
                HR, analytics, and more — all in one unified platform.
              </p>
              <p>
                Developing a workspace where every team member feels valued, connected, and heard.
                Building technology that increases productivity and helps organizations scale while
                keeping their culture strong across any distance.
              </p>
            </Reveal>
          </div>
        </div>
      </section>

      <section className="ab-section">
        <div className="site-wrap">
          <Heading title="Our Story" sub="From one frustration to one workspace" />
          <ol className="ab-story">
            {STORY.map((s, i) => (
              <Reveal as="li" key={s.step} className="ab-card ab-story-card" delay={i * 0.08}>
                <div className="ab-story-top"><span className="ab-story-num" aria-hidden="true">{i + 1}</span>{s.step}</div>
                <p>{s.text}</p>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      <section className="ab-section ab-alt">
        <div className="site-wrap">
          <Heading title="Our Values" sub="What We Stand For" />
          <Reveal className="fp-cap-grid fp-cap-grid-3 ab-values">
            {VALUES.map(v => (
              <div key={v.title} className="fp-cap-card">
                <div className="fp-cap-check" aria-hidden="true"><v.icon size={16} /></div>
                <div>
                  <p className="fp-cap-text">{v.title}</p>
                  <p className="fp-cap-sub">{v.desc}</p>
                </div>
              </div>
            ))}
          </Reveal>
        </div>
      </section>

      <section className="ab-section">
        <div className="site-wrap">
          <Heading title="Our Journey" />
          <ol className="ab-timeline" data-about-timeline>
            {MILESTONES.map((m, i) => (
              <Reveal as="li" key={m.title} className="ab-mile" delay={i * 0.06}>
                <span className="ab-mile-dot" aria-hidden="true"><m.icon size={14} /></span>
                <div className="ab-mile-card">
                  <span className="ab-mile-year">{m.year}</span>
                  <h3>{m.title}</h3>
                  <p>{m.desc}</p>
                </div>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      <section className="ab-section ab-alt">
        <div className="site-wrap">
          <Heading title="Connect With Us" sub="Reach the team wherever suits you" />
          <div className="ab-connect" data-about-connect>
            {LIVE_LINKS.map((l, i) => {
              const I = BRAND_ICON[l.icon];
              const inner = (
                <>
                  <span className="ab-connect-icon" aria-hidden="true"><I size={18} /></span>
                  <span className="ab-connect-name">{l.name}</span>
                  <span className="ab-connect-desc">{l.desc}</span>
                </>
              );
              return (
                <Reveal key={l.name} delay={i * 0.04} className="ab-connect-cell">
                  {l.url.startsWith('/')
                    ? <Link to={l.url} className="ab-connect-card">{inner}</Link>
                    : (
                      <a href={l.url} className="ab-connect-card"
                        target={l.url.startsWith('http') ? '_blank' : undefined}
                        rel={l.url.startsWith('http') ? 'noopener noreferrer' : undefined}>
                        {inner}
                      </a>
                    )}
                </Reveal>
              );
            })}
          </div>
          <div className="ab-soon" data-about-soon>
            <span className="ab-soon-label">Coming soon</span>
            <ul aria-label="Coming soon">
              {SOON_LINKS.map(s => {
                const I = BRAND_ICON[s.icon];
                return <li key={s.name} className="ab-soon-chip" title={`${s.name}: coming soon`}><I size={13} aria-hidden="true" />{s.name}</li>;
              })}
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}

const styles = `
  .ab-root { min-height: 100vh; background: var(--bg); color: var(--text); }

  .ab-reveal { opacity: 0; transform: translateY(18px); transition: opacity 0.6s ease, transform 0.6s ease; }
  .ab-reveal.is-in { opacity: 1; transform: none; }
  @media (prefers-reduced-motion: reduce) { .ab-reveal { opacity: 1; transform: none; transition: none; } }
  @media print { .ab-reveal { opacity: 1 !important; transform: none !important; } }

  /* Hero */
  .ab-hero {
    position: relative; background: var(--bg2); border-bottom: 1px solid var(--border);
    padding: clamp(32px,5vw,56px) 0 clamp(32px,4vw,48px);
    background-image: radial-gradient(ellipse 60% 70% at 50% 0%, rgba(25,118,210,0.08), transparent);
  }
  .ab-hero-inner { text-align: center; }
  .ab-title { font-size: clamp(30px,5vw,54px); font-weight: 900; letter-spacing: -0.035em; line-height: 1.08; margin: 0 0 14px; color: var(--text); }
  .ab-title span { color: #1565C0; }
  .ab-lead { font-size: clamp(15px,1.6vw,18px); color: var(--text2); line-height: 1.7; margin: 0 auto 26px; max-width: 760px; }
  .ab-stats { list-style: none; margin: clamp(28px,4vw,44px) 0 0; padding: 0; display: grid; grid-template-columns: repeat(4, minmax(0,1fr)); gap: 16px; }
  .ab-stat {
    display: flex; flex-direction: column; align-items: center; gap: 4px; text-align: center;
    padding: 22px 18px; border-radius: 14px; background: var(--bg); border: 1px solid var(--border);
  }
  .ab-stat-icon { width: 38px; height: 38px; border-radius: 10px; display: inline-flex; align-items: center; justify-content: center; background: rgba(25,118,210,0.1); color: #1565C0; margin-bottom: 6px; }
  .ab-stat-num { font-size: clamp(30px,3.6vw,40px); font-weight: 900; color: #1565C0; line-height: 1; letter-spacing: -0.02em; }
  .ab-stat-label { font-size: 14.5px; font-weight: 700; color: var(--text); }
  .ab-stat-sub { font-size: 12.5px; color: var(--text3); line-height: 1.5; max-width: 260px; }

  /* Sections */
  .ab-section { padding: clamp(40px,6vw,72px) 0; }
  .ab-alt { background: var(--bg2); border-top: 1px solid var(--border); border-bottom: 1px solid var(--border); }
  .ab-card { background: var(--bg); border: 1px solid var(--border); border-radius: 16px; padding: clamp(22px,3vw,34px); }
  .ab-section:not(.ab-alt) .ab-card { background: var(--bg2); }
  .ab-prose { font-size: 15.5px; color: var(--text2); line-height: 1.8; text-align: left; }
  .ab-prose p { margin: 0 0 14px; }
  .ab-prose p:last-child { margin-bottom: 0; }
  .ab-prose h3 { font-size: clamp(20px,2.4vw,24px); font-weight: 800; color: var(--text); margin: 0 0 14px; letter-spacing: -0.01em; }
  .ab-prose h3 span { color: #1976D2; }
  .ab-prose-cols { column-count: 2; column-gap: 48px; margin-bottom: 20px; }
  .ab-prose-cols p { break-inside: avoid; }
  .ab-two { display: grid; grid-template-columns: repeat(2, minmax(0,1fr)); gap: 20px; }

  /* Leadership */
  .ab-leaders { display: grid; grid-template-columns: repeat(2, minmax(0,1fr)); gap: 24px; }
  .ab-leader {
    display: flex; gap: clamp(18px,2.4vw,28px); align-items: center; text-align: left;
    padding: clamp(18px,2.4vw,26px); border-radius: 18px; background: var(--bg2); border: 1px solid var(--border);
  }
  .ab-leader-photo {
    position: relative; flex-shrink: 0; width: clamp(140px,14vw,200px); aspect-ratio: 1; border-radius: 14px; overflow: hidden;
    background: linear-gradient(135deg, #1976D2, #1565C0); display: flex; align-items: center; justify-content: center;
  }
  .ab-leader-photo span { font-size: 44px; font-weight: 800; color: #fff; }
  .ab-leader-photo img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .ab-leader-info { min-width: 0; }
  .ab-leader-info h3 { font-size: clamp(18px,1.8vw,22px); font-weight: 800; color: var(--text); margin: 0 0 4px; }
  .ab-leader-role { display: block; color: #1565C0; font-size: 14px; font-weight: 700; margin-bottom: 10px; }
  .ab-leader-info p { font-size: 14.5px; color: var(--text2); line-height: 1.65; margin: 0 0 16px; }
  .ab-leader-links { display: flex; flex-wrap: wrap; gap: 8px; }
  .ab-leader-links a, .ab-leader-links .is-pending {
    width: 36px; height: 36px; border-radius: 10px; display: inline-flex; align-items: center; justify-content: center;
    border: 1px solid var(--border); background: var(--bg); color: var(--text2); transition: color 0.15s, border-color 0.15s, background 0.15s;
  }
  .ab-leader-links a:hover { color: #1565C0; border-color: #1565C0; background: rgba(25,118,210,0.06); }
  .ab-leader-links a:focus-visible, .ab-connect-card:focus-visible { outline: 2px solid #1976D2; outline-offset: 2px; }
  .ab-leader-links .is-pending { opacity: 0.4; cursor: default; }

  /* Story */
  .ab-story { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(3, minmax(0,1fr)); gap: 20px; }
  .ab-story-card { text-align: left; }
  .ab-story-top { display: flex; align-items: center; gap: 10px; font-size: 16px; font-weight: 800; color: var(--text); margin-bottom: 12px; }
  .ab-story-num { width: 30px; height: 30px; border-radius: 9px; background: #1565C0; color: #fff; font-size: 14px; font-weight: 800; display: inline-flex; align-items: center; justify-content: center; }
  .ab-story-card p { margin: 0; font-size: 15px; color: var(--text2); line-height: 1.75; }

  /* Journey: a line across on wide screens, down the side on phones. */
  .ab-timeline { list-style: none; margin: 0; padding: 0; position: relative; display: grid; grid-template-columns: repeat(6, minmax(0,1fr)); gap: 16px; }
  .ab-timeline::before { content: ''; position: absolute; left: 8%; right: 8%; top: 17px; height: 2px; border-radius: 2px; background: linear-gradient(90deg, #1565C0, #42A5F5); }
  .ab-mile { position: relative; display: flex; flex-direction: column; align-items: center; }
  .ab-mile-dot {
    position: relative; z-index: 1; width: 36px; height: 36px; border-radius: 50%; flex-shrink: 0; margin-bottom: 14px;
    background: var(--bg); border: 2px solid #1976D2; color: #1565C0; display: inline-flex; align-items: center; justify-content: center;
  }
  .ab-mile-card { width: 100%; flex: 1; box-sizing: border-box; padding: 16px; border-radius: 12px; border: 1px solid var(--border); background: var(--bg2); text-align: left; transition: border-color 0.15s; }
  .ab-mile:hover .ab-mile-card { border-color: #1976D2; }
  .ab-mile:hover .ab-mile-dot { background: #1565C0; color: #fff; }
  .ab-mile-year { display: block; font-size: 12px; font-weight: 800; color: #1565C0; margin-bottom: 4px; }
  .ab-mile-card h3 { font-size: 15px; font-weight: 800; color: var(--text); margin: 0 0 4px; }
  .ab-mile-card p { font-size: 13.5px; color: var(--text2); line-height: 1.6; margin: 0; }

  /* Connect */
  .ab-connect { display: grid; grid-template-columns: repeat(6, minmax(0,1fr)); gap: 14px; }
  .ab-connect-cell { display: flex; }
  .ab-connect-card {
    flex: 1; display: flex; flex-direction: column; align-items: center; gap: 6px; text-align: center;
    padding: 22px 14px; border-radius: 14px; border: 1px solid var(--border); background: var(--bg);
    color: var(--text); text-decoration: none; transition: border-color 0.15s, transform 0.15s;
  }
  .ab-connect-card:hover { border-color: #1565C0; transform: translateY(-2px); }
  .ab-connect-icon { width: 42px; height: 42px; border-radius: 12px; display: inline-flex; align-items: center; justify-content: center; background: rgba(25,118,210,0.1); color: #1565C0; margin-bottom: 4px; }
  .ab-connect-name { font-size: 15px; font-weight: 800; }
  .ab-connect-desc { font-size: 12.5px; color: var(--text3); line-height: 1.5; }
  .ab-soon { margin-top: 22px; display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 10px; }
  .ab-soon-label { font-size: 12px; font-weight: 800; color: var(--text3); text-transform: uppercase; letter-spacing: 0.06em; }
  .ab-soon ul { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; }
  .ab-soon-chip { display: inline-flex; align-items: center; gap: 6px; padding: 6px 12px; border-radius: 999px; border: 1px dashed var(--border); color: var(--text3); font-size: 12.5px; font-weight: 600; }

  @media (max-width: 1279px) {
    .ab-timeline { grid-template-columns: repeat(3, minmax(0,1fr)); row-gap: 24px; }
    .ab-timeline::before { display: none; }
    .ab-connect { grid-template-columns: repeat(3, minmax(0,1fr)); }
  }
  @media (max-width: 1099px) {
    .ab-leaders { grid-template-columns: minmax(0,1fr); }
    .ab-stats { grid-template-columns: repeat(2, minmax(0,1fr)); }
  }
  @media (max-width: 899px) {
    .ab-prose-cols { column-count: 1; }
    .ab-two, .ab-story { grid-template-columns: minmax(0,1fr); }
  }
  @media (max-width: 699px) {
    .ab-timeline { grid-template-columns: minmax(0,1fr); gap: 14px; }
    .ab-timeline::before { display: block; left: 17px; right: auto; top: 0; bottom: 0; width: 2px; height: auto; background: linear-gradient(180deg, #1565C0, #42A5F5); }
    .ab-mile { flex-direction: row; align-items: flex-start; gap: 14px; }
    .ab-mile-dot { margin-bottom: 0; }
    .ab-connect { grid-template-columns: repeat(2, minmax(0,1fr)); }
    .ab-leader { flex-direction: column; align-items: flex-start; }
    .ab-leader-photo { width: 120px; }
    .ab-stats { gap: 10px; }
    .ab-stat { padding: 16px 10px; }
    .ab-stat-sub { font-size: 12px; }
  }
`;
