"use client";
export default function ErrorPage({reset}:{reset:()=>void}){return <section className="box stack" role="alert"><h2>Bu bölüm yüklenemedi</h2><p>Bağlantıyı ve panel servislerini kontrol edin.</p><button onClick={reset}>Tekrar dene</button></section>}
