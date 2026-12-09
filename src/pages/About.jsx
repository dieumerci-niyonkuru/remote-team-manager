import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, Users, Zap, Shield, Globe, Code, Heart, Rocket, Star,
  GitBranch, MessageSquare, CheckSquare, BarChart3, Calendar, Brain,
  Target, Clock, Award, TrendingUp, Sparkles, Mail, Phone, ExternalLink,
  Check,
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

const VALUES = [
  { icon: <Users size={22} />, title: 'Team First', desc: 'Remote teams deserve world-class tools. Everything we build starts with the question: does this make teamwork better?', color: '#1976D2' },
  { icon: <Zap size={22} />, title: 'Speed & Reliability', desc: 'Your team cannot afford downtime. We obsess over performance, uptime, and instant responsiveness.', color: '#1565C0' },
  { icon: <Shield size={22} />, title: 'Privacy & Security', desc: 'Your workspace data is yours. Enterprise-grade security standards, always.', color: '#2196F3' },
  { icon: <Globe size={22} />, title: 'Built for Everyone', desc: 'Available in 20+ languages across 26 regions — great tools should cross language barriers.', color: '#1976D2' },
  { icon: <Heart size={22} />, title: 'Open Source', desc: 'Transparency is a feature, not a bug. Our codebase is open for inspection, contribution, and customization.', color: '#1565C0' },
  { icon: <Brain size={22} />, title: 'AI-Powered', desc: 'Intelligent insights, smart suggestions, and automated workflows powered by cutting-edge AI.', color: '#42A5F5' },
];

const FEATURES_HIGHLIGHT = [
  { icon: <MessageSquare size={16} />, label: 'Real-time Chat', color: '#1976D2' },
  { icon: <CheckSquare size={16} />, label: 'Task Management', color: '#2196F3' },
  { icon: <BarChart3 size={16} />, label: 'Analytics', color: '#1565C0' },
  { icon: <Calendar size={16} />, label: 'Calendar', color: '#42A5F5' },
  { icon: <Brain size={16} />, label: 'AI Assistant', color: '#1976D2' },
  { icon: <Target size={16} />, label: 'OKR Tracking', color: '#2196F3' },
  { icon: <GitBranch size={16} />, label: 'Integrations', color: '#1565C0' },
  { icon: <Shield size={16} />, label: 'Security', color: '#42A5F5' },
];

const MILESTONES = [
  { year: '2024', title: 'Idea Born', desc: 'The frustration of juggling 12 tools sparked the idea for a unified platform', icon: Sparkles },
  { year: '2024', title: 'First Prototype', desc: 'Built the core: tasks, projects, and real-time chat in one place', icon: Code },
  { year: '2025', title: 'AI Integration', desc: 'Added AI-powered insights, smart suggestions, and automated workflows', icon: Brain },
  { year: '2025', title: 'Full Platform', desc: 'Calendar, OKR, HR, Files, Wiki, Automations — a complete workspace', icon: Rocket },
  { year: '2025', title: 'Open Source', desc: 'Made the entire platform open source for the community', icon: Heart },
  { year: '2026', title: 'Growing Fast', desc: 'Continuous improvements driven by user feedback and community contributions', icon: TrendingUp },
];

const SOCIAL_LINKS = [
  { name: 'LinkedIn', desc: 'Professional network', url: 'https://www.linkedin.com/in/dieu-merci-niyonkuru-7725b1363/', color: '#1976D2', icon: 'linkedin' },
  { name: 'GitHub', desc: 'Open-source projects', url: '', color: '#1565C0', icon: 'github' },
  { name: 'X', desc: 'News and updates', url: 'https://x.com/dieumercin21', color: '#2196F3', icon: 'x' },
  { name: 'Instagram', desc: 'Brand and community', url: '', color: '#42A5F5', icon: 'instagram' },
  { name: 'Facebook', desc: 'Community updates', url: '', color: '#1976D2', icon: 'facebook' },
  { name: 'YouTube', desc: 'Tutorials and demos', url: '', color: '#1565C0', icon: 'youtube' },
  { name: 'Discord', desc: 'Community discussions', url: '', color: '#2196F3', icon: 'discord' },
  { name: 'Telegram', desc: 'Announcements', url: '', color: '#42A5F5', icon: 'telegram' },
  { name: 'WhatsApp', desc: 'Direct communication', url: '', color: '#1976D2', icon: 'whatsapp' },
  { name: 'Reddit', desc: 'Developer discussions', url: '', color: '#1565C0', icon: 'reddit' },
  { name: 'TikTok', desc: 'Short product videos', url: '', color: '#2196F3', icon: 'tiktok' },
  { name: 'Threads', desc: 'Conversations and updates', url: '', color: '#42A5F5', icon: 'threads' },
  { name: 'Email', desc: 'Get in touch with our team directly', url: 'mailto:dieumercin21@gmail.com', color: '#2196F3', icon: 'email' },
  { name: 'Phone', desc: 'Call us for support or inquiries', url: 'tel:+250793516483', color: '#42A5F5', icon: 'phone' },
  { name: 'Website', desc: 'Visit remoteam.app for the full experience', url: '/', color: '#1976D2', icon: 'globe' },
];

const STATS = [
  { number: '20+', label: 'Features', icon: Zap },
  { number: '18+', label: 'Integrations', icon: GitBranch },
  { number: '20+', label: 'Languages', icon: Globe },
  { number: '100%', label: 'Open Source', icon: Code },
];

function useReveal(threshold = 0.15) {
  const [visible, setVisible] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setVisible(true); obs.disconnect(); }
    }, { threshold });
    obs.observe(el);
    return () => obs.disconnect();
  }, [threshold]);
  return { visible, ref };
}

function RevealSection({ children, delay = 0, style = {} }) {
  const { visible, ref } = useReveal();
  return (
    <div ref={ref} style={{
      opacity: visible ? 1 : 0,
      transform: visible ? 'translateY(0)' : 'translateY(28px)',
      transition: `all 0.7s cubic-bezier(0.4,0,0.2,1) ${delay}s`,
      ...style,
    }}>
      {children}
    </div>
  );
}

export default function About() {
  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', color: 'var(--text)' }}>

      {/* Team Header */}
      <div style={{
        position: 'relative',
        background: 'var(--bg2)',
        padding: '0 clamp(16px,4vw,24px) clamp(24px,3vw,36px)',
        textAlign: 'left',
        borderBottom: '1px solid var(--border)',
        overflow: 'hidden',
      }}>
        <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse 60% 50% at 50% 30%, rgba(25,118,210,0.07), transparent)', pointerEvents: 'none' }} />
        <div style={{ maxWidth: 1200, margin: '0 auto', position: 'relative', zIndex: 1 }}>
          <div style={{ textAlign: 'center', maxWidth: 680, margin: '0 auto' }}>
            <div className="fp-eyebrow" style={{ justifyContent: 'center' }}>The People Behind RemoteTeam</div>
            <h1 style={{
              fontSize: 'clamp(28px,5vw,48px)', fontWeight: 800, color: 'var(--text)',
              marginBottom: 10, lineHeight: 1.1, letterSpacing: '-0.03em', marginTop: 0,
            }}>
              Building the <span style={{ color: '#1565C0' }}>Future</span> of Remote Work.
            </h1>
            <p style={{ fontSize: 'clamp(15px,1.8vw,17px)', color: 'var(--text2)', lineHeight: 1.7, margin: '0 0 28px' }}>
              Meet the passionate minds behind RemoteTeam — a team driven by technology, innovation, and a shared
              vision to make remote collaboration simpler, smarter, and more productive.
            </p>
          </div>

          <div className="dash-heading-wrap">
            <h2 className="dash-heading"><span className="dash-line" />Leadership<span className="dash-line" /></h2>
          </div>

          {/* Team Cards — Photo-forward */}
          <div className="about-team-grid-v3">
            {/* Dieu Merci */}
            <div className="about-team-card-v3">
              <div className="about-team-photo-v3">
                <span className="about-team-photo-fallback">DN</span>
                <img src="/founder.jpg" alt="Dieu Merci Niyonkuru" onError={e => { e.currentTarget.style.display = 'none'; }} />
              </div>
              <div className="about-team-info-v3">
                <h3>Dieu Merci Niyonkuru</h3>
                <span className="about-team-role-text">Founder & CEO of RemoTeam</span>
                <p className="about-team-bio-v3">
                  Software engineer and entrepreneur passionate about building tools that make remote teams more productive.
                </p>
                <div className="about-team-socials-inline">
                  <a href="https://www.linkedin.com/in/dieu-merci-niyonkuru-7725b1363/" target="_blank" rel="noreferrer" title="LinkedIn"><LinkedinIcon size={15} /></a>
                  <a href="https://x.com/dieumercin21" target="_blank" rel="noreferrer" title="X"><XIcon size={15} /></a>
                  <a href="https://github.com/dieumerci-niyonkuru" target="_blank" rel="noreferrer" title="GitHub"><GithubIcon size={15} /></a>
                  <a href="mailto:dieumercin21@gmail.com" title="Email"><Mail size={15} /></a>
                  <a href="tel:+250793516483" title="Phone"><Phone size={15} /></a>
                </div>
              </div>
            </div>

            {/* Kellia */}
            <div className="about-team-card-v3">
              <div className="about-team-photo-v3">
                <span className="about-team-photo-fallback">BK</span>
                <img src="/kellia.png" alt="BERWA KAYITARE Kellia" onError={e => { e.currentTarget.style.display = 'none'; }} />
              </div>
              <div className="about-team-info-v3">
                <h3>BERWA KAYITARE Kellia</h3>
                <span className="about-team-role-text">Co-Founder & Product Designer</span>
                <p className="about-team-bio-v3">
                  Creative product designer with a keen eye for detail and a passion for user-centered design.
                </p>
                <div className="about-team-socials-inline">
                  <span className="pending" title="LinkedIn (link coming soon)"><LinkedinIcon size={15} /></span>
                  <span className="pending" title="X (link coming soon)"><XIcon size={15} /></span>
                  <span className="pending" title="GitHub (link coming soon)"><GithubIcon size={15} /></span>
                  <a href="mailto:berwakellia22@gmail.com" title="Email"><Mail size={15} /></a>
                  <a href="tel:+250791888161" title="Phone"><Phone size={15} /></a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div style={{ maxWidth: 1200, margin: '0 auto', padding: 'clamp(36px,6vw,72px) clamp(16px,4vw,40px)' }}>

        {/* Who We Are */}
        <RevealSection delay={0.1} style={{ marginBottom: 'clamp(40px,6vw,64px)' }}>
          <div className="dash-heading-wrap">
            <h2 className="dash-heading"><span className="dash-line" />Who We Are<span className="dash-line" /></h2>
            <p className="dash-heading-sub">Built for distributed teams, from Rwanda</p>
          </div>
          <div style={{
            background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 16,
            padding: 'clamp(24px,4vw,40px)', marginBottom: 32,
            fontSize: 'clamp(14px,1.5vw,15px)', color: 'var(--text2)', lineHeight: 1.85,
            display: 'flex', flexDirection: 'column', gap: 16,
          }}>
            <p style={{ margin: 0 }}>
              RemoTeam is a platform built to help distributed teams access all the tools they need for collaboration,
              productivity, and growth — both individually and as an organization.
            </p>
            <p style={{ margin: 0 }}>
              RemoTeam was born in Rwanda from the belief that great teamwork should not depend on physical proximity.
              We set out to build an all-in-one workspace that brings projects, communication, HR, and business operations
              together — so teams can focus on what matters most: doing meaningful work.
            </p>
            <p style={{ margin: 0 }}>
              This platform was created to support remote-first teams and organizations around the world in
              building stronger cultures, shipping faster, and empowering every team member to do their best work
              from anywhere.
            </p>
            <p style={{ margin: 0 }}>
              RemoTeam focuses on tools that are intuitive, powerful, and human — helping teams stay connected,
              aligned, and productive no matter where they are.
            </p>
          </div>

          <div className="about-whoweare-grid">
            <div style={{
              background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 16,
              padding: 'clamp(24px,3vw,36px)',
            }}>
              <h3 style={{ fontSize: 'clamp(20px,3vw,26px)', fontWeight: 800, marginBottom: 16, color: 'var(--text)' }}>
                Our <span style={{ color: '#1976D2' }}>responsibilities</span>
              </h3>
              <div style={{ fontSize: 'clamp(14px,1.5vw,15px)', color: 'var(--text2)', lineHeight: 1.85, display: 'flex', flexDirection: 'column', gap: 14 }}>
                <p style={{ margin: 0 }}>
                  We are building RemoTeam to ensure that the key to empowering distributed teams is the belief
                  that people everywhere have the potential to do great things. Through this platform, our mission
                  is to give teams access to world-class tools and workflows that help them collaborate, communicate,
                  and grow together.
                </p>
                <p style={{ margin: 0 }}>
                  We want teams to believe that distance is never a barrier — that with the right tools,
                  any group of people can build something extraordinary, no matter where they are located.
                </p>
              </div>
            </div>

            <div style={{
              background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 16,
              padding: 'clamp(24px,3vw,36px)',
            }}>
              <h3 style={{ fontSize: 'clamp(20px,3vw,26px)', fontWeight: 800, marginBottom: 16, color: 'var(--text)' }}>
                Our <span style={{ color: '#1976D2' }}>goals</span>
              </h3>
              <div style={{ fontSize: 'clamp(14px,1.5vw,15px)', color: 'var(--text2)', lineHeight: 1.85, display: 'flex', flexDirection: 'column', gap: 14 }}>
                <p style={{ margin: 0 }}>
                  Empowering teams by providing 120+ built-in tools for project management, communication,
                  HR, analytics, and more — all in one unified platform.
                </p>
                <p style={{ margin: 0 }}>
                  Developing a workspace where every team member feels valued, connected, and heard.
                  Building technology that increases productivity and helps organizations scale while
                  keeping their culture strong across any distance.
                </p>
              </div>
            </div>
          </div>
        </RevealSection>

        {/* Stats Row */}
        <RevealSection style={{ marginBottom: 'clamp(40px,6vw,64px)' }}>
          <div className="about-stats-grid">
            {STATS.map((s, i) => {
              const Icon = s.icon;
              return (
                <div key={i} style={{
                  textAlign: 'center', padding: 'clamp(20px,3vw,32px)',
                  background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 14,
                }}>
                  <Icon size={20} style={{ color: 'var(--brand)', marginBottom: 8 }} />
                  <div style={{ fontSize: 'clamp(28px,4vw,36px)', fontWeight: 800, color: 'var(--brand)', lineHeight: 1 }}>{s.number}</div>
                  <div style={{ fontSize: 13, color: 'var(--text2)', fontWeight: 600, marginTop: 4 }}>{s.label}</div>
                </div>
              );
            })}
          </div>
        </RevealSection>

        {/* Story */}
        <RevealSection style={{ marginBottom: 'clamp(40px,6vw,64px)' }}>
          <div className="dash-heading-wrap">
            <h2 className="dash-heading"><span className="dash-line" />Our Story<span className="dash-line" /></h2>
            <p className="dash-heading-sub">From one frustration to one workspace</p>
          </div>
          <div style={{ fontSize: 'clamp(14px,1.5vw,15px)', color: 'var(--text2)', lineHeight: 1.85, display: 'flex', flexDirection: 'column', gap: 16 }}>
            <p style={{ margin: 0 }}>
              RemoTeam Manager started from a simple frustration: managing a distributed team
              meant juggling a dozen different tools — one for tasks, another for chat, a separate
              one for docs, and yet another for video calls. Context was constantly lost between apps,
              and nothing felt connected.
            </p>
            <p style={{ margin: 0 }}>
              We set out to build a single workspace where projects, communication, and goals live
              together — so teams can focus on shipping great work instead of switching between tabs.
            </p>
            <p style={{ margin: 0 }}>
              Today, RemoTeam Manager is an open-source platform that combines project management,
              real-time chat, Kanban boards, knowledge base, OKR tracking, HR management, calendar,
              file sharing, automations, and AI-powered insights into one cohesive experience.
            </p>
          </div>
        </RevealSection>

        {/* Values */}
        <RevealSection delay={0.1} style={{ marginBottom: 'clamp(40px,6vw,64px)' }}>
          <div className="dash-heading-wrap">
            <h2 className="dash-heading"><span className="dash-line" />Our Values<span className="dash-line" /></h2>
            <p className="dash-heading-sub">What We Stand For</p>
          </div>
          <div className="fp-cap-grid fp-cap-grid-3">
            {VALUES.map((v, i) => (
              <AboutValueCard key={i} value={v} index={i} />
            ))}
          </div>
        </RevealSection>

        {/* Milestones Timeline */}
        <RevealSection delay={0.1} style={{ marginBottom: 'clamp(40px,6vw,64px)' }}>
          <div className="dash-heading-wrap" style={{ marginBottom: 'clamp(20px,3vw,32px)' }}>
            <h2 className="dash-heading" style={{ marginBottom: 0 }}><span className="dash-line" />Our Journey<span className="dash-line" /></h2>
          </div>
          <div style={{ position: 'relative', paddingLeft: 32 }}>
            <div style={{ position: 'absolute', left: 11, top: 0, bottom: 0, width: 2, background: 'linear-gradient(to bottom, var(--brand), var(--accent))', borderRadius: 2 }} />
            {MILESTONES.map((m, i) => {
              const Icon = m.icon;
              return <MilestoneItem key={i} milestone={m} Icon={Icon} index={i} />;
            })}
          </div>
        </RevealSection>

        {/* Connect With Us */}
        <RevealSection delay={0.1} style={{ marginBottom: 'clamp(40px,6vw,64px)' }}>
          <div className="dash-heading-wrap">
            <h2 className="dash-heading"><span className="dash-line" />Connect With Us<span className="dash-line" /></h2>
          </div>
          <div className="fp-cap-grid fp-cap-grid-3">
            {SOCIAL_LINKS.map((link, i) => (
              <SocialCard key={i} link={link} index={i} />
            ))}
          </div>
        </RevealSection>
      </div>

      {/* ═══ CTA ═══ */}
      <section className="fp-bottom-cta">
        <div className="fp-bottom-inner">
          <h2 className="fp-bottom-h">Ready to transform your remote team?</h2>
          <p className="fp-bottom-sub">Join thousands of teams already using RemoTeam to collaborate better.</p>
          <div className="fp-cta-row">
            <Link to="/register" className="fp-cta-primary">
              Get Started Free <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </section>

      <style>{MARKETING_SHARED_STYLES + `
        .about-stats-grid {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 16px;
        }
        .about-team-grid-v3 {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 300px));
          gap: clamp(20px,3vw,32px);
          text-align: left;
          justify-content: center;
        }
        .about-team-photo-v3 {
          position: relative;
          width: 100%;
          aspect-ratio: 1;
          border-radius: 14px;
          overflow: hidden;
          background: linear-gradient(135deg, #1976D2, #1565C0);
          display: flex;
          align-items: center;
          justify-content: center;
          margin-bottom: 16px;
        }
        .about-team-photo-fallback {
          font-size: 48px;
          font-weight: 800;
          color: #fff;
        }
        .about-team-photo-v3 img {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          object-fit: cover;
        }
        .about-team-info-v3 h3 {
          font-size: 18px;
          font-weight: 800;
          color: var(--text);
          margin: 0 0 2px;
        }
        .about-team-role-text {
          display: block;
          color: #1565C0;
          font-size: 13.5px;
          font-weight: 700;
          margin: 0 0 8px;
        }
        .about-team-bio-v3 {
          font-size: 13.5px;
          color: var(--text2);
          line-height: 1.6;
          margin: 0 0 12px;
        }
        .about-team-socials-inline {
          display: flex;
          gap: 12px;
        }
        .about-team-socials-inline a {
          color: var(--text3);
          display: flex;
          transition: color 0.15s;
        }
        .about-team-socials-inline a:hover {
          color: #1565C0;
        }
        .fp-cap-card-pending { cursor: default; }
        .fp-cap-card-pending:hover { background: var(--bg) !important; }
        .about-team-socials-inline .pending {
          color: var(--text3);
          display: flex;
          opacity: 0.4;
          cursor: default;
        }
        .about-whoweare-grid {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 20px;
        }
        @media (max-width: 640px) {
          .about-team-grid-v3 { grid-template-columns: 1fr; max-width: 420px; margin-left: auto; margin-right: auto; }
        }
        @media (max-width: 768px) {
          .about-stats-grid { grid-template-columns: repeat(2, 1fr); }
          .about-whoweare-grid { grid-template-columns: 1fr; }
        }
        @media (max-width: 480px) {
          .about-stats-grid { grid-template-columns: repeat(2, 1fr); }
        }
      `}</style>
    </div>
  );
}

function AboutValueCard({ value, index }) {
  const { visible, ref } = useReveal();
  return (
    <div
      ref={ref}
      className="fp-cap-card"
      style={{
        opacity: visible ? 1 : 0,
        transform: visible ? 'translateY(0)' : 'translateY(16px)',
        transition: `opacity 0.5s ease ${index * 0.06}s, transform 0.5s ease ${index * 0.06}s`,
      }}>
      <div className="fp-cap-check">{React.cloneElement(value.icon, { size: 16 })}</div>
      <div>
        <p className="fp-cap-text">{value.title}</p>
        <p className="fp-cap-sub">{value.desc}</p>
      </div>
    </div>
  );
}

function MilestoneItem({ milestone: m, Icon, index }) {
  const [hovered, setHovered] = useState(false);
  const { visible, ref } = useReveal();
  return (
    <div ref={ref}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        display: 'flex', gap: 16, marginBottom: 24, position: 'relative',
        opacity: visible ? 1 : 0,
        transform: visible ? 'translateX(0)' : 'translateX(-20px)',
        transition: `all 0.5s cubic-bezier(0.4,0,0.2,1) ${index * 0.1}s`,
      }}>
      <div style={{
        position: 'absolute', left: -32, top: 0,
        width: 24, height: 24, borderRadius: '50%',
        background: hovered ? 'var(--brand)' : 'var(--bg2)',
        border: '2px solid var(--brand)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        transition: 'background 0.3s',
        zIndex: 1,
      }}>
        <Icon size={10} style={{ color: hovered ? '#fff' : 'var(--brand)' }} />
      </div>
      <div style={{
        flex: 1, padding: '14px 18px',
        background: 'var(--bg-card)', border: `1px solid ${hovered ? 'var(--brand)' : 'var(--border)'}`,
        borderRadius: 8,
        transition: 'border-color 0.15s',
      }}>
        <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--brand)', marginBottom: 4, display: 'block' }}>{m.year}</span>
        <h3 style={{ fontSize: 15, fontWeight: 800, color: 'var(--text)', margin: '0 0 4px' }}>{m.title}</h3>
        <p style={{ fontSize: 13, color: 'var(--text2)', lineHeight: 1.6, margin: 0 }}>{m.desc}</p>
      </div>
    </div>
  );
}

function SocialCard({ link, index }) {
  const { visible, ref } = useReveal();
  const iconMap = {
    linkedin: <LinkedinIcon size={16} />,
    x: <XIcon size={16} />,
    github: <GithubIcon size={16} />,
    instagram: <InstagramIcon size={16} />,
    facebook: <FacebookIcon size={16} />,
    youtube: <YoutubeIcon size={16} />,
    discord: <DiscordIcon size={16} />,
    telegram: <TelegramIcon size={16} />,
    whatsapp: <WhatsappIcon size={16} />,
    reddit: <RedditIcon size={16} />,
    tiktok: <TiktokIcon size={16} />,
    threads: <ThreadsIcon size={16} />,
    email: <Mail size={16} />,
    phone: <Phone size={16} />,
    globe: <Globe size={16} />,
  };
  const pending = !link.url;
  const Tag = pending ? 'div' : 'a';
  const tagProps = pending ? { title: `${link.name} — coming soon` } : { href: link.url, target: link.url.startsWith('/') ? undefined : '_blank', rel: 'noreferrer' };
  return (
    <Tag ref={ref} {...tagProps}
      className={`fp-cap-card${pending ? ' fp-cap-card-pending' : ''}`}
      style={{
        textDecoration: 'none',
        opacity: visible ? (pending ? 0.55 : 1) : 0,
        transform: visible ? 'translateY(0)' : 'translateY(16px)',
        transition: `opacity 0.5s ease ${index * 0.05}s, transform 0.5s ease ${index * 0.05}s`,
      }}>
      <div className="fp-cap-check">{iconMap[link.icon]}</div>
      <div>
        <p className="fp-cap-text">{link.name}</p>
        <p className="fp-cap-sub">{pending ? 'Coming soon' : link.desc}</p>
      </div>
    </Tag>
  );
}
