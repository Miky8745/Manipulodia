import VerejnostPage from './VerejnostPage.tsx';

// Student endpoint: same flow as the public one (nickname -> character picker -> /play),
// just under /zaci.
function ZaciPage()
{
    return <VerejnostPage basePath="/zaci" />;
}

export default ZaciPage;
