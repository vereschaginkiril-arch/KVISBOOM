import asyncio
import sys
import aiohttp

sys.stdout.reconfigure(encoding='utf-8')


async def host_bot():
    async with aiohttp.ClientSession() as session:
        ws = await session.ws_connect("http://localhost:8000/ws")
        await ws.send_json({"type": "host_create", "quizId": "sample-general"})
        msg = await ws.receive_json()
        pin = msg["pin"]
        print(f"GAME_PIN={pin}")
        print(f"JOIN_URL=http://localhost:8000/play.html?pin={pin}")
        sys.stdout.flush()

        async for msg in ws:
            if msg.type != aiohttp.WSMsgType.TEXT:
                continue
            import json
            data = json.loads(msg.data)
            mtype = data.get("type")
            if mtype == "player_joined":
                print(f"Player joined: {data['players']}")
                sys.stdout.flush()
            elif mtype == "question_start":
                print(f"Question {data['questionIndex']+1}: {data['question']}")
                sys.stdout.flush()
            elif mtype == "question_results":
                print(f"Results: correct={data['correctIndex']}, distribution={data['distribution']}")
                sys.stdout.flush()
            elif mtype == "tick":
                pass
            elif mtype == "answer_count":
                print(f"Answers: {data['answered']}/{data['total']}")
                sys.stdout.flush()


if __name__ == "__main__":
    asyncio.run(host_bot())