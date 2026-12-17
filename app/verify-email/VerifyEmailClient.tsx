'use client';

import Button from '../components/Button';
import Heading from '../components/Heading';
import useLogInModal from '../hooks/useLogInModal';

interface VerifyEmailClientProps {
    title: string;
    subtitle: string;
    success: boolean;
}

const VerifyEmailClient: React.FC<VerifyEmailClientProps> = ({ title, subtitle, success }) => {
    const logInModal = useLogInModal();

    return (
        <div className="flex h-[60vh] flex-col items-center justify-center px-4">
            <div className="surface-card w-full max-w-xl p-8 text-center md:p-10" role={success ? 'status' : 'alert'}>
                <p className="eyebrow mb-2">Maidenhead Central</p>
                <Heading level={1} title={title} subtitle={subtitle} center />
                <div className="mx-auto mt-6 w-52">
                    <Button label="Sign in" outline={!success} onClick={logInModal.onOpen} />
                </div>
            </div>
        </div>
    );
};

export default VerifyEmailClient;
