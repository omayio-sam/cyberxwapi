# 🌍 GLOBAL API Integration Guide - Works with ANY System!

## ✅ Your API is NOW SUPER FLEXIBLE!

**Base URL**: `http://localhost:5000` (or your deployed URL)
**Endpoint**: `/api/send-message`
**Methods**: `POST`, `GET`, `PUT`, `PATCH`, `DELETE` - ALL METHODS WORK!

## 🔑 API Key (Only Required Header)
```
X-API-Key: a8473577995450d2d83f213fcbc0150f2a0445814a36825b5389c0628133bfd6
```

## 📝 Flexible Data Formats (All Work!)

### Option 1: JSON Body (Traditional)
```json
{
  "to": "254716695593",
  "message": "Your message here"
}
```

### Option 2: Alternative Field Names
```json
{
  "phone": "254716695593",
  "text": "Your message here"
}
```

### Option 3: More Field Name Options
```json
{
  "number": "254716695593",
  "msg": "Your message here"
}
```

### Option 4: Query Parameters (GET requests)
```
GET /api/send-message?to=254716695593&message=Hello%20World
```

### Option 5: Mixed Field Names
```json
{
  "recipient": "254716695593",
  "body": "Your message here"
}
```

## 🔥 NO HEADERS REQUIRED! (NEW FEATURE)

Your external system can now include the API key directly in the request:

### API Key in JSON Body
```json
{
  "api_key": "a8473577995450d2d83f213fcbc0150f2a0445814a36825b5389c0628133bfd6",
  "to": "254716695593",
  "message": "Your message here"
}
```

### API Key with Alternative Names
```json
{
  "apikey": "your-api-key",
  "phone": "254716695593", 
  "text": "Message"
}
```

### API Key in Query Parameters
```
GET /api/send-message?key=your-api-key&to=254716695593&message=Hello
```

### Supported API Key Field Names:
- `api_key`
- `apikey`  
- `key`
- `token`

The API will automatically detect and use the API key from any of these sources!

## Phone Number Format
- **Always use international format**: `254716695593`
- **Don't use**: `+254716695593`, `0716695593`, or spaces/dashes
- **Kenya numbers**: Remove leading `0` and add `254`

## Example Working Request
```bash
curl -X POST "http://localhost:5000/api/send-message" \
  -H "Content-Type: application/json" \
  -H "X-API-Key: a8473577995450d2d83f213fcbc0150f2a0445814a36825b5389c0628133bfd6" \
  -d '{"to":"254716695593","message":"Test message from external system"}'
```

## Expected Response
### Success (200 OK)
```json
{
  "success": true,
  "messageId": "3EB0A140313DE8C935D7D7"
}
```

### Errors
- **401**: Missing or invalid API key
- **400**: WhatsApp session not connected
- **429**: Rate limit exceeded
- **500**: Server error

## Configuration for WhatsApp Business Server2

Based on your screenshot, configure:

1. **API Key Field**: 
   - Value: `a8473577995450d2d83f213fcbc0150f2a0445814a36825b5389c0628133bfd6`
   - Format: Exactly as shown (no X-API-Key prefix in the value field)

2. **Phone Number Field**: 
   - Your number: `254734265579` (sender)
   - Customer numbers: Use international format without `+`

3. **Endpoint URL**: 
   - Full URL: `http://localhost:5000/api/send-message`
   - Method: POST

## Testing Your External System

If messages aren't sending, check:

1. **Network**: Can your external system reach our server?
2. **Headers**: Ensure `Content-Type: application/json` is set
3. **Phone Format**: Use `254716695593`, not `+254716695593`
4. **WhatsApp Status**: Ensure WhatsApp is connected (green status)

## Debug Steps

1. Check if requests are reaching our server (logs will show "🔑 EXTERNAL API CALL DETECTED")
2. Verify API key is being sent correctly
3. Ensure phone numbers are in correct format
4. Check WhatsApp connection status

Your API key is confirmed working - the issue is likely in configuration or request format.