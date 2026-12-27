import type {Metadata,Viewport} from "next";import "./globals.css";
export const metadata:Metadata={title:"S7K Trading V2",description:"Forex charting and S7K indicator platform",manifest:"/manifest.json",appleWebApp:{capable:true,statusBarStyle:"black-translucent",title:"S7K Trading"}};
export const viewport:Viewport={themeColor:"#090d16",width:"device-width",initialScale:1};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en"><body>{children}<script dangerouslySetInnerHTML={{__html:`if('serviceWorker'in navigator){window.addEventListener('load',()=>navigator.serviceWorker.register('/sw.js').catch(console.error))}`}}/></body></html>}
