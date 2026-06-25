import React from 'react';

const Footer: React.FC = () => {
  const currentYear = new Date().getFullYear();

  return (
    <footer
      className="w-full border-t border-gray-200 text-gray-800"
      style={{
        background: 'linear-gradient(90deg, #e0f2fe 0%, #f0fdf4 100%)'
      }}
    >
      <div className="container mx-auto px-4 md:px-6 lg:px-8 py-4">
        <div className="flex justify-center items-center">
          <div className="flex flex-wrap items-center justify-center gap-4 text-sm">
            <span>© {currentYear} Tata SPIRO AI </span>
            <span className="text-gray-400">|</span>
            <a
              href="/"
              className="hover:text-blue-700 transition-colors"
            >
              Privacy Policy
            </a>
            <span className="text-gray-400">|</span>
            <a
              href="/"
              className="hover:text-blue-700 transition-colors"
            >
              Cookie Policy
            </a>
            <span className="text-gray-400">|</span>
            <a
              href="/"
              className="hover:text-blue-700 transition-colors"
            >
              Terms of Use
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;