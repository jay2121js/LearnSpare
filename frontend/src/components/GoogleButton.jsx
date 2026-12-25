import React from 'react';
import { FcGoogle } from 'react-icons/fc';

function GoogleButton({ onClick }) {
  return (
    <button
      onClick={onClick}
      className="field flex items-center justify-center w-full text-sm hover:bg-surface-hover"
    >
      <FcGoogle className="mr-2 text-xl" />
      <span>Continue with Google</span>
    </button>
  );
}

export default GoogleButton;
