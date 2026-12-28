const I = ({ d, size = 20, fill }: { d: string; size?: number; fill?: boolean }) => <svg width={size} height={size} viewBox="0 0 24 24" fill={fill ? 'currentColor' : 'none'} stroke={fill ? 'none' : 'currentColor'} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;
export const Eye = () => <I d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Zm9.5 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z" />;
export const Close = () => <I d="M6 6l12 12M18 6 6 18" />;
export const Play = () => <I fill d="M8 5.2v13.6a.8.8 0 0 0 1.2.7l11-6.8a.8.8 0 0 0 0-1.4l-11-6.8a.8.8 0 0 0-1.2.7Z" />;
export const Pause = () => <I fill d="M7 5h3.6v14H7zM13.4 5H17v14h-3.6z" />;
export const Gear = () => <I d="M4 7h9M17 7h3M4 17h3M11 17h9M15 9.4a2.4 2.4 0 1 0 0-4.8 2.4 2.4 0 0 0 0 4.8ZM9 19.4a2.4 2.4 0 1 0 0-4.8 2.4 2.4 0 0 0 0 4.8Z" />;
export const Loupe = () => <I d="M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13ZM15.5 15.5 20 20" />;
export const Pin = () => <I d="M12 21v-6M7.5 15h9l-1.7-4.2V5.6l1.2-1.6H8l1.2 1.6v5.2L7.5 15Z" />;
export const Help = () => <I d="M9.2 9.2a2.9 2.9 0 1 1 4.3 2.6c-1 .6-1.5 1.1-1.5 2.2M12 17.4v.1M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z" />;
