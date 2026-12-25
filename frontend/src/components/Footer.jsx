function Footer() {
  return (
    <footer className="border-t border-border bg-surface-muted py-8 mt-auto" role="contentinfo">
      <div className="flex flex-col sm:flex-row justify-between items-center mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <p className="text-sm text-text-muted">
          &copy; {new Date().getFullYear()} LearnSpare. All rights reserved.
        </p>
        <nav aria-label="Footer Navigation" className="flex space-x-4 mt-4 sm:mt-0">
          <a href="/about" className="text-sm text-text-muted hover:text-brand-600 transition-colors">
            About
          </a>
          <a href="https://github.com/jay2121js" className="text-sm text-text-muted hover:text-brand-600 transition-colors">
            Contact
          </a>
        </nav>
      </div>
    </footer>
  );
}

export default Footer;
