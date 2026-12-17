import { notFound } from 'next/navigation';
import ResetForm from './ResetForm';

export default function ForgotPassword() {
  if (process.env.NODE_ENV !== 'development') notFound();
  return <ResetForm />;
}
