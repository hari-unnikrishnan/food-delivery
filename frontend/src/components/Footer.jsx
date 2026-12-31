import { Link } from 'react-router-dom';
import { Sparkles } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="bg-[#141414] text-neutral-300 mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 grid grid-cols-1 md:grid-cols-4 gap-10">
        <div>
          <Link to="/" className="flex items-center gap-2.5 text-white mb-4">
            <div className="w-8 h-8 rounded-lg bg-[#FF5A1F] flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-white" />
            </div>
            <span className="text-lg font-extrabold">ZestCraft</span>
          </Link>
          <p className="text-sm text-neutral-400 leading-relaxed">
            Artisanal kitchens, real-time dispatch, and enterprise restaurant operations in one unified platform.
          </p>
        </div>

        <div>
          <h4 className="text-white font-semibold text-sm mb-3">Explore</h4>
          <ul className="space-y-2 text-sm text-neutral-400">
            <li><Link to="/restaurants" className="hover:text-white transition">All Restaurants</Link></li>
            <li><Link to="/categories" className="hover:text-white transition">Food Categories</Link></li>
            <li><Link to="/offers" className="hover:text-white transition">Offers & Coupons</Link></li>
            <li><Link to="/search" className="hover:text-white transition">Search Dishes</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="text-white font-semibold text-sm mb-3">Portals</h4>
          <ul className="space-y-2 text-sm text-neutral-400">
            <li><Link to="/restaurant-dashboard" className="hover:text-white transition">Restaurant Dashboard</Link></li>
            <li><Link to="/delivery-dashboard" className="hover:text-white transition">Delivery Partner App</Link></li>
            <li><Link to="/admin-dashboard" className="hover:text-white transition">Admin ERP</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="text-white font-semibold text-sm mb-3">Company</h4>
          <ul className="space-y-2 text-sm text-neutral-400">
            <li><Link to="/about" className="hover:text-white transition">About Us</Link></li>
            <li><Link to="/contact" className="hover:text-white transition">Contact Support</Link></li>
            <li><Link to="/orders" className="hover:text-white transition">Track Order</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-neutral-800 py-5 text-center text-xs text-neutral-500">
        © {new Date().getFullYear()} ZestCraft Platform. Built with React, Django REST & MySQL/SQLite.
      </div>
    </footer>
  );
}
