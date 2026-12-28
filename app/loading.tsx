import Loader from "./components/Loader";
import Container from "./components/Container";

const Loading = () => {
    return (
        // As tall as the screen, so the footer doesn't jump when the page arrives
        <div className="min-h-screen">
            <Container>
                <Loader />
            </Container>
        </div>
    )
}

export default Loading;