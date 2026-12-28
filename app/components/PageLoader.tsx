import Container from './Container';
import Loader from './Loader';

const PageLoader = () => (
    // As tall as the screen, so the footer doesn't jump when the page arrives
    <div className="min-h-screen">
        <Container>
            <Loader />
        </Container>
    </div>
);

export default PageLoader;
