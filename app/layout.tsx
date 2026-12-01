import type { Metadata } from 'next';
import './style.css';
export const metadata:Metadata={title:'Notentracker',description:'Dein Stundenplan, deine Termine und deine Prüfungen an einem Ort.'};
export default function Layout({children}:{children:React.ReactNode}){return <html lang="de-CH"><body>{children}</body></html>}
