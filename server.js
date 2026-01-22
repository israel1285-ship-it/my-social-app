const express = require('express');
const axios = require('axios');
const cors = require('cors');
const dotenv = require('dotenv');
const cron = require('node-cron');

dotenv.config();
const app = express();
app.use(cors());
app.use(express.json());

let syncConfig = {
    tiktokUser: "", 
    youtubeToken: process.env.YOUTUBE_ACCESS_TOKEN || "", 
    lastVideoId: "", 
    isActive: false 
};

cron.schedule('*/5 * * * *', async () => {
    if (!syncConfig.isActive || !syncConfig.tiktokUser) return;
    try {
        const res = await axios.get(`https://www.tikwm.com/api/user/posts?unique_id=${syncConfig.tiktokUser}`);
        const latestVideo = res.data.data?.videos?.[0];
        if (latestVideo && latestVideo.video_id !== syncConfig.lastVideoId) {
            syncConfig.lastVideoId = latestVideo.video_id;
            setTimeout(async () => {
                await uploadProcess(latestVideo);
            }, 60000); // המתנה של דקה
        }
    } catch (e) { console.error(e.message); }
});

async function uploadProcess(video) {
    try {
        const videoBuffer = await axios.get(video.play, { responseType: 'arraybuffer' });
        await axios.post(
            "[https://www.googleapis.com/upload/youtube/v3/videos?part=snippet,status](https://www.googleapis.com/upload/youtube/v3/videos?part=snippet,status)",
            videoBuffer.data,
            {
                headers: {
                    'Authorization': `Bearer ${syncConfig.youtubeToken}`,
                    'Content-Type': 'video/mp4'
                },
                params: {
                    snippet: { title: video.title || "My Short", description: "Auto-synced #shorts" },
                    status: { privacyStatus: "public", selfDeclaredMadeForKids: false }
                }
            }
        );
    } catch (e) { console.error(e.message); }
}

app.post('/api/settings', (req, res) => {
    const { tiktokUser, active } = req.body;
    syncConfig.tiktokUser = tiktokUser;
    syncConfig.isActive = active;
    res.json({ success: true });
});

app.get('/api/status', (req, res) => res.json(syncConfig));
app.get('/', (req, res) => res.send("Server is running!"));

app.listen(process.env.PORT || 3000);
