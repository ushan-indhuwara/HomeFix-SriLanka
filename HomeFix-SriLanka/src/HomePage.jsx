import React from 'react';
import { 
  Search, ShieldCheck, FileText, DollarSign, Star, 
  MapPin, CheckCircle, ChevronRight, Menu, 
  Wrench, Droplet, Snowflake, Sparkles, Hammer, Paintbrush 
} from 'lucide-react';

export default function HomePage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 font-sans antialiased">
      
      {/* ================= NAVBAR ================= */}
      <header className="bg-white border-b border-slate-100 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
          <div className="flex items-center gap-2.5 cursor-pointer">
            <div className="bg-blue-600 text-white p-2 rounded-xl shadow-md shadow-blue-500/20 flex items-center justify-center font-bold text-lg">
              🛠️
            </div>
            <span className="text-2xl font-extrabold tracking-tight text-slate-900">HomeFix</span>
          </div>

          <nav className="hidden md:flex items-center gap-8 font-medium text-sm text-slate-600">
            <a href="#" className="text-blue-600 font-semibold transition">Home</a>
            <a href="#" className="hover:text-blue-600 transition">Services</a>
            <a href="#" className="hover:text-blue-600 transition">How it works</a>
            <a href="#" className="hover:text-blue-600 transition">Providers</a>
            <a href="#" className="hover:text-blue-600 transition">Contact</a>
          </nav>

          <div className="hidden md:flex items-center gap-4">
            <div className="flex items-center bg-slate-100 rounded-full p-1 text-xs font-semibold">
              <button className="bg-white text-slate-900 px-3 py-1 rounded-full shadow-sm">EN</button>
              <button className="text-slate-500 px-3 py-1 hover:text-slate-800 transition">SI</button>
            </div>
            <button className="text-sm font-semibold text-slate-700 hover:text-blue-600 px-4 py-2 transition">
              Log in
            </button>
            <button className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold px-5 py-2.5 rounded-xl shadow-lg shadow-blue-600/20 transition">
              Sign up
            </button>
          </div>

          <div className="md:hidden flex items-center">
            <button className="p-2 text-slate-600 hover:text-slate-900">
              <Menu className="w-6 h-6" />
            </button>
          </div>
        </div>
      </header>

      {/* ================= HERO SECTION ================= */}
      <section className="bg-white pt-8 pb-16 border-b border-slate-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500 mb-6">
            <span className="flex items-center gap-1 text-blue-600 bg-blue-50 px-2.5 py-1 rounded-md font-semibold">
              <CheckCircle className="w-3.5 h-3.5" /> Admin-verified providers
            </span>
            <span>•</span>
            <span>Itemised quotations</span>
            <span>•</span>
            <span>Tracked jobs</span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-7">
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black text-slate-900 tracking-tight leading-[1.15] mb-6">
                Find trusted home service professionals
              </h1>
              <p className="text-lg text-slate-600 max-w-2xl mb-8 leading-relaxed">
                Describe your problem, compare itemised quotations from verified electricians, plumbers, AC technicians and more — then book with confidence.
              </p>

              <div className="bg-white p-3 rounded-2xl shadow-xl shadow-slate-200/50 border border-slate-100 flex flex-col md:flex-row items-center gap-3">
                <div className="flex-1 w-full flex items-center gap-3 px-3 py-2 bg-slate-50 rounded-xl border border-slate-200/60">
                  <Search className="w-5 h-5 text-slate-400 shrink-0" />
                  <select className="w-full bg-transparent text-slate-700 font-medium text-sm focus:outline-none cursor-pointer">
                    <option>Select a service</option>
                    <option>Electrical</option>
                    <option>Plumbing</option>
                    <option>AC Install & Repair</option>
                    <option>Cleaning</option>
                  </select>
                </div>

                <div className="flex-1 w-full flex items-center gap-3 px-3 py-2 bg-slate-50 rounded-xl border border-slate-200/60">
                  <MapPin className="w-5 h-5 text-slate-400 shrink-0" />
                  <input 
                    type="text" 
                    placeholder="Your location (e.g. Colombo 05)" 
                    defaultValue="Colombo 05"
                    className="w-full bg-transparent text-slate-700 font-medium text-sm focus:outline-none placeholder-slate-400"
                  />
                </div>

                <button className="w-full md:w-auto bg-amber-500 hover:bg-amber-600 text-white font-bold px-8 py-3.5 rounded-xl transition shadow-lg shadow-amber-500/20 shrink-0">
                  Search
                </button>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-2.5 text-xs font-semibold text-slate-600">
                <span className="text-slate-400">Popular:</span>
                <span className="bg-slate-100 px-3 py-1.5 rounded-lg hover:bg-slate-200 cursor-pointer transition">Electrician</span>
                <span className="bg-slate-100 px-3 py-1.5 rounded-lg hover:bg-slate-200 cursor-pointer transition">Plumber</span>
                <span className="bg-slate-100 px-3 py-1.5 rounded-lg hover:bg-slate-200 cursor-pointer transition">AC repair</span>
                <span className="bg-slate-100 px-3 py-1.5 rounded-lg hover:bg-slate-200 cursor-pointer transition">Cleaning</span>
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-6 text-xs font-medium text-slate-500">
                <span className="flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-blue-600" /> Admin-verified
                </span>
                <span className="flex items-center gap-1.5">
                  <FileText className="w-4 h-4 text-blue-600" /> Compare quotas
                </span>
                <span className="flex items-center gap-1.5">
                  <DollarSign className="w-4 h-4 text-blue-600" /> Prices in LKR
                </span>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="w-full h-80 sm:h-96 bg-slate-100 rounded-3xl border border-slate-200/60 flex flex-col items-center justify-center text-slate-400 shadow-inner">
                <div className="w-16 h-16 rounded-full bg-slate-200/60 flex items-center justify-center mb-3">
                  <Search className="w-8 h-8 text-slate-400" />
                </div>
                <span className="text-sm font-medium">Worker photo</span>
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* ================= STATS BAR ================= */}
      <section className="bg-white border-b border-slate-100 py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-center md:text-left divide-y md:divide-y-0 md:divide-x divide-slate-100">
            <div className="px-4">
              <div className="text-3xl font-black text-slate-900 tracking-tight">500+</div>
              <div className="text-sm font-medium text-slate-500 mt-1">Providers</div>
            </div>
            <div className="px-4 pt-4 md:pt-0">
              <div className="text-3xl font-black text-slate-900 tracking-tight">10K+</div>
              <div className="text-sm font-medium text-slate-500 mt-1">Jobs done</div>
            </div>
            <div className="px-4 pt-4 md:pt-0">
              <div className="text-3xl font-black text-slate-900 tracking-tight">15 min</div>
              <div className="text-sm font-medium text-slate-500 mt-1">Avg response</div>
            </div>
            <div className="px-4 pt-4 md:pt-0">
              <div className="text-3xl font-black text-slate-900 tracking-tight flex items-center justify-center md:justify-start gap-1">
                4.8 <Star className="w-5 h-5 fill-amber-400 text-amber-400" />
              </div>
              <div className="text-sm font-medium text-slate-500 mt-1">Average rating</div>
            </div>
          </div>
        </div>
      </section>

      {/* ================= REQUEST, COMPARE, BOOK ================= */}
      <section className="py-20 bg-slate-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-12">
            <h2 className="text-3xl font-extrabold text-slate-900 tracking-tight">Request, compare, book</h2>
            <p className="text-slate-500 mt-2">A simple four-step process, controlled end-to-end by the platform.</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            
            <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm relative overflow-hidden group hover:shadow-md transition">
              <div className="flex justify-between items-start mb-6">
                <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-xl flex items-center justify-center font-bold">
                  <FileText className="w-6 h-6" />
                </div>
                <span className="text-4xl font-black text-slate-100 select-none">1</span>
              </div>
              <h3 className="font-bold text-lg text-slate-900 mb-2">Request service</h3>
              <p className="text-sm text-slate-500 leading-relaxed">Describe the job, add photos, pick a time and location.</p>
            </div>

            <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm relative overflow-hidden group hover:shadow-md transition">
              <div className="flex justify-between items-start mb-6">
                <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-xl flex items-center justify-center font-bold">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <span className="text-4xl font-black text-slate-100 select-none">2</span>
              </div>
              <h3 className="font-bold text-lg text-slate-900 mb-2">Compare quotes</h3>
              <p className="text-sm text-slate-500 leading-relaxed">Receive itemised quotes with price, scope and availability.</p>
            </div>

            <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm relative overflow-hidden group hover:shadow-md transition">
              <div className="flex justify-between items-start mb-6">
                <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-xl flex items-center justify-center font-bold">
                  <CheckCircle className="w-6 h-6" />
                </div>
                <span className="text-4xl font-black text-slate-100 select-none">3</span>
              </div>
              <h3 className="font-bold text-lg text-slate-900 mb-2">Book & track</h3>
              <p className="text-sm text-slate-500 leading-relaxed">Select one quote, then follow status from Scheduled to Completed.</p>
            </div>

            <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm relative overflow-hidden group hover:shadow-md transition">
              <div className="flex justify-between items-start mb-6">
                <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-xl flex items-center justify-center font-bold">
                  <Star className="w-6 h-6" />
                </div>
                <span className="text-4xl font-black text-slate-100 select-none">4</span>
              </div>
              <h3 className="font-bold text-lg text-slate-900 mb-2">Review</h3>
              <p className="text-sm text-slate-500 leading-relaxed">After completion, rate the provider to help others decide.</p>
            </div>

          </div>
        </div>
      </section>

      {/* ================= EXPLORE SERVICES ================= */}
      <section className="py-16 bg-white border-t border-b border-slate-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h2 className="text-3xl font-extrabold text-slate-900 tracking-tight">Explore our services</h2>
              <p className="text-slate-500 mt-1">Verified professionals across the most common home-maintenance needs.</p>
            </div>
            <a href="#" className="text-blue-600 font-semibold text-sm flex items-center gap-1 hover:underline">
              View all <ChevronRight className="w-4 h-4" />
            </a>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            
            <div className="bg-slate-50 hover:bg-blue-50/50 border border-slate-100 p-5 rounded-2xl text-center transition cursor-pointer group">
              <div className="w-12 h-12 bg-white shadow-sm rounded-xl flex items-center justify-center mx-auto mb-3 text-blue-600 group-hover:bg-blue-600 group-hover:text-white transition">
                <Wrench className="w-5 h-5" />
              </div>
              <h4 className="font-bold text-slate-900 text-sm">Electrical</h4>
              <p className="text-xs text-slate-400 mt-1">120 providers</p>
            </div>

            <div className="bg-slate-50 hover:bg-blue-50/50 border border-slate-100 p-5 rounded-2xl text-center transition cursor-pointer group">
              <div className="w-12 h-12 bg-white shadow-sm rounded-xl flex items-center justify-center mx-auto mb-3 text-blue-600 group-hover:bg-blue-600 group-hover:text-white transition">
                <Droplet className="w-5 h-5" />
              </div>
              <h4 className="font-bold text-slate-900 text-sm">Plumbing</h4>
              <p className="text-xs text-slate-400 mt-1">98 providers</p>
            </div>

            <div className="bg-slate-50 hover:bg-blue-50/50 border border-slate-100 p-5 rounded-2xl text-center transition cursor-pointer group">
              <div className="w-12 h-12 bg-white shadow-sm rounded-xl flex items-center justify-center mx-auto mb-3 text-blue-600 group-hover:bg-blue-600 group-hover:text-white transition">
                <Snowflake className="w-5 h-5" />
              </div>
              <h4 className="font-bold text-slate-900 text-sm">AC install & repair</h4>
              <p className="text-xs text-slate-400 mt-1">74 providers</p>
            </div>

            <div className="bg-slate-50 hover:bg-blue-50/50 border border-slate-100 p-5 rounded-2xl text-center transition cursor-pointer group">
              <div className="w-12 h-12 bg-white shadow-sm rounded-xl flex items-center justify-center mx-auto mb-3 text-blue-600 group-hover:bg-blue-600 group-hover:text-white transition">
                <Sparkles className="w-5 h-5" />
              </div>
              <h4 className="font-bold text-slate-900 text-sm">Cleaning</h4>
              <p className="text-xs text-slate-400 mt-1">188 providers</p>
            </div>

            <div className="bg-slate-50 hover:bg-blue-50/50 border border-slate-100 p-5 rounded-2xl text-center transition cursor-pointer group">
              <div className="w-12 h-12 bg-white shadow-sm rounded-xl flex items-center justify-center mx-auto mb-3 text-blue-600 group-hover:bg-blue-600 group-hover:text-white transition">
                <Hammer className="w-5 h-5" />
              </div>
              <h4 className="font-bold text-slate-900 text-sm">Carpentry</h4>
              <p className="text-xs text-slate-400 mt-1">61 providers</p>
            </div>

            <div className="bg-slate-50 hover:bg-blue-50/50 border border-slate-100 p-5 rounded-2xl text-center transition cursor-pointer group">
              <div className="w-12 h-12 bg-white shadow-sm rounded-xl flex items-center justify-center mx-auto mb-3 text-blue-600 group-hover:bg-blue-600 group-hover:text-white transition">
                <Paintbrush className="w-5 h-5" />
              </div>
              <h4 className="font-bold text-slate-900 text-sm">Painting</h4>
              <p className="text-xs text-slate-400 mt-1">57 providers</p>
            </div>

          </div>
        </div>
      </section>

      {/* ================= TOP-RATED PROFESSIONALS NEAR YOU ================= */}
      <section className="py-20 bg-slate-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between mb-8">
            <h2 className="text-3xl font-extrabold text-slate-900 tracking-tight">Top-rated professionals near you</h2>
            <button className="border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-sm px-4 py-2 rounded-xl transition shadow-sm">
              Browse all providers
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            
            <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-12 h-12 rounded-xl bg-blue-900 text-white font-bold flex items-center justify-center text-lg">
                    NP
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900 leading-tight">Nimal Perera Electricals</h3>
                    <p className="text-xs text-slate-400 mt-0.5">Electrical • Wiring • Repairs</p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-2">
                  <span className="flex items-center text-amber-500">
                    4.8 <Star className="w-3.5 h-3.5 fill-amber-400 ml-0.5" />
                  </span>
                  <span className="text-slate-400 font-normal">(120 reviews)</span>
                </div>

                <div className="flex items-center gap-1 text-xs text-slate-500 mb-4">
                  <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" /> Colombo, Kandy
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-100 mb-4">
                  <span className="bg-emerald-50 text-emerald-700 font-semibold text-xs px-2.5 py-1 rounded-md flex items-center gap-1">
                    <CheckCircle className="w-3 h-3" /> Verified
                  </span>
                  <span className="text-xs text-slate-400 font-medium">Rs. 2,500</span>
                </div>
              </div>

              <button className="w-full border border-slate-200 hover:border-blue-600 hover:text-blue-600 text-slate-700 text-sm font-semibold py-2.5 rounded-xl transition text-center">
                View profile
              </button>
            </div>

            <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-12 h-12 rounded-xl bg-purple-700 text-white font-bold flex items-center justify-center text-lg">
                    KP
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900 leading-tight">Kesun Plumbing Services</h3>
                    <p className="text-xs text-slate-400 mt-0.5">Plumbing • Leak repair</p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-2">
                  <span className="flex items-center text-amber-500">
                    4.7 <Star className="w-3.5 h-3.5 fill-amber-400 ml-0.5" />
                  </span>
                  <span className="text-slate-400 font-normal">(84 reviews)</span>
                </div>

                <div className="flex items-center gap-1 text-xs text-slate-500 mb-4">
                  <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" /> Nugegoda, Maharagama
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-100 mb-4">
                  <span className="bg-emerald-50 text-emerald-700 font-semibold text-xs px-2.5 py-1 rounded-md flex items-center gap-1">
                    <CheckCircle className="w-3 h-3" /> Verified
                  </span>
                  <span className="text-xs text-slate-400 font-medium">Rs. 2,000</span>
                </div>
              </div>

              <button className="w-full border border-slate-200 hover:border-blue-600 hover:text-blue-600 text-slate-700 text-sm font-semibold py-2.5 rounded-xl transition text-center">
                View profile
              </button>
            </div>

            <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-12 h-12 rounded-xl bg-teal-700 text-white font-bold flex items-center justify-center text-lg">
                    CA
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900 leading-tight">CoolAir Technicians</h3>
                    <p className="text-xs text-slate-400 mt-0.5">AC install & service</p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-2">
                  <span className="flex items-center text-amber-500">
                    4.9 <Star className="w-3.5 h-3.5 fill-amber-400 ml-0.5" />
                  </span>
                  <span className="text-slate-400 font-normal">(92 reviews)</span>
                </div>

                <div className="flex items-center gap-1 text-xs text-slate-500 mb-4">
                  <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" /> Colombo 05
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-100 mb-4">
                  <span className="bg-emerald-50 text-emerald-700 font-semibold text-xs px-2.5 py-1 rounded-md flex items-center gap-1">
                    <CheckCircle className="w-3 h-3" /> Verified
                  </span>
                  <span className="text-xs text-slate-400 font-medium">Rs. 3,500</span>
                </div>
              </div>

              <button className="w-full border border-slate-200 hover:border-blue-600 hover:text-blue-600 text-slate-700 text-sm font-semibold py-2.5 rounded-xl transition text-center">
                View profile
              </button>
            </div>

            <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-12 h-12 rounded-xl bg-rose-700 text-white font-bold flex items-center justify-center text-lg">
                    LC
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900 leading-tight">Lanka Clean Pro</h3>
                    <p className="text-xs text-slate-400 mt-0.5">Home & office cleaning</p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-2">
                  <span className="flex items-center text-amber-500">
                    4.5 <Star className="w-3.5 h-3.5 fill-amber-400 ml-0.5" />
                  </span>
                  <span className="text-slate-400 font-normal">(152 reviews)</span>
                </div>

                <div className="flex items-center gap-1 text-xs text-slate-500 mb-4">
                  <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" /> Galle, Matara
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-100 mb-4">
                  <span className="bg-emerald-50 text-emerald-700 font-semibold text-xs px-2.5 py-1 rounded-md flex items-center gap-1">
                    <CheckCircle className="w-3 h-3" /> Verified
                  </span>
                  <span className="text-xs text-slate-400 font-medium">Rs. 4,000</span>
                </div>
              </div>

              <button className="w-full border border-slate-200 hover:border-blue-600 hover:text-blue-600 text-slate-700 text-sm font-semibold py-2.5 rounded-xl transition text-center">
                View profile
              </button>
            </div>

          </div>
        </div>
      </section>

      {/* ================= VERIFIED EXPLANATION CARD ================= */}
      <section className="py-12 bg-white border-t border-b border-slate-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-slate-50/60 border border-slate-200/60 rounded-3xl p-8 lg:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            
            <div className="lg:col-span-5">
              <span className="inline-block text-emerald-600 bg-emerald-50 font-semibold text-xs px-3 py-1 rounded-full mb-3">
                Trust & Safety
              </span>
              <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight mb-4">
                What does “Verified” mean on HomeFix?
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                A provider is shown as Verified only after an administrator reviews their submitted evidence and records a decision. Private documents are never displayed publicly.
              </p>
            </div>

            <div className="lg:col-span-7 space-y-3">
              <div className="bg-white p-4 rounded-2xl border border-slate-100 flex items-center gap-3 shadow-sm">
                <CheckCircle className="w-5 h-5 text-emerald-500 shrink-0" />
                <span className="text-sm font-medium text-slate-700">Identity and experience evidence reviewed by an administrator</span>
              </div>
              <div className="bg-white p-4 rounded-2xl border border-slate-100 flex items-center gap-3 shadow-sm">
                <CheckCircle className="w-5 h-5 text-emerald-500 shrink-0" />
                <span className="text-sm font-medium text-slate-700">Decision, reason, reviewer and time are kept in an audit log</span>
              </div>
              <div className="bg-white p-4 rounded-2xl border border-slate-100 flex items-center gap-3 shadow-sm">
                <CheckCircle className="w-5 h-5 text-emerald-500 shrink-0" />
                <span className="text-sm font-medium text-slate-700">The badge appears only after approval — never before</span>
              </div>
              <div className="bg-white p-4 rounded-2xl border border-slate-100 flex items-center gap-3 shadow-sm">
                <CheckCircle className="w-5 h-5 text-emerald-500 shrink-0" />
                <span className="text-sm font-medium text-slate-700">Reviews can only be written after a completed booking</span>
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* ================= WORKER CTA BANNER ================= */}
      <section className="py-12 bg-slate-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-[#0b1c3d] rounded-3xl p-8 lg:p-12 flex flex-col md:flex-row items-center justify-between gap-6 shadow-xl">
            <div>
              <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight mb-2">
                Are you a skilled worker?
              </h2>
              <p className="text-slate-300 text-sm max-w-xl">
                Create a professional profile, receive nearby job requests and build a trusted reputation.
              </p>
            </div>
            <button className="bg-amber-500 hover:bg-amber-600 text-white font-bold px-8 py-4 rounded-xl transition shadow-lg shadow-amber-500/25 shrink-0">
              Apply as a provider
            </button>
          </div>
        </div>
      </section>

      {/* ================= FOOTER ================= */}
      <footer className="bg-[#071328] text-slate-400 text-sm pt-16 pb-12 border-t border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          
          <div className="grid grid-cols-1 md:grid-cols-12 gap-10 mb-12">
            
            <div className="md:col-span-6 space-y-4">
              <div className="flex items-center gap-2">
                <div className="bg-blue-600 text-white p-1.5 rounded-lg font-bold text-base">
                  🛠️
                </div>
                <span className="text-xl font-bold text-white tracking-tight">HomeFix</span>
              </div>
              <p className="text-slate-400 text-xs sm:text-sm max-w-sm leading-relaxed">
                Trusted home service professionals across Sri Lanka — verified providers, transparent quotations, tracked jobs.
              </p>
            </div>

            <div className="md:col-span-2 space-y-3">
              <h4 className="text-white font-semibold text-xs uppercase tracking-wider">Services</h4>
              <ul className="space-y-2 text-xs">
                <li><a href="#" className="hover:text-white transition">Electrical</a></li>
                <li><a href="#" className="hover:text-white transition">Plumbing</a></li>
                <li><a href="#" className="hover:text-white transition">AC repair</a></li>
                <li><a href="#" className="hover:text-white transition">Cleaning</a></li>
                <li><a href="#" className="hover:text-white transition">Carpentry</a></li>
                <li><a href="#" className="hover:text-white transition">Painting</a></li>
              </ul>
            </div>

            <div className="md:col-span-2 space-y-3">
              <h4 className="text-white font-semibold text-xs uppercase tracking-wider">Company</h4>
              <ul className="space-y-2 text-xs">
                <li><a href="#" className="hover:text-white transition">How it works</a></li>
                <li><a href="#" className="hover:text-white transition">Verification policy</a></li>
                <li><a href="#" className="hover:text-white transition">Contact</a></li>
                <li><a href="#" className="hover:text-white transition">Privacy notice</a></li>
              </ul>
            </div>

            <div className="md:col-span-2 space-y-3">
              <h4 className="text-white font-semibold text-xs uppercase tracking-wider">For providers</h4>
              <ul className="space-y-2 text-xs">
                <li><a href="#" className="hover:text-white transition">Join HomeFix</a></li>
                <li><a href="#" className="hover:text-white transition">Provider guide</a></li>
                <li><a href="#" className="hover:text-white transition">Terms of service</a></li>
              </ul>
            </div>

          </div>

          <div className="pt-8 border-t border-slate-800/80 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 gap-4">
            <p>© 2026 HomeFix Sri Lanka • GEP4100 Software Design in Group • Academic prototype</p>
            <div className="flex gap-4">
              <a href="#" className="hover:text-slate-400 transition">Privacy</a>
              <a href="#" className="hover:text-slate-400 transition">Terms</a>
              <a href="#" className="hover:text-slate-400 transition">Support</a>
            </div>
          </div>

        </div>
      </footer>

    </div>
  );
}