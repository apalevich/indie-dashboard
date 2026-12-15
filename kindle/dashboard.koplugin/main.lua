-- Indie Dashboard: shows the PNGs that /mnt/us/dashboard/pull.sh brings from your server.
local Blitbuffer = require("ffi/blitbuffer")
local Device = require("device")
local Font = require("ui/font")
local Geom = require("ui/geometry")
local GestureRange = require("ui/gesturerange")
local ImageWidget = require("ui/widget/imagewidget")
local InfoMessage = require("ui/widget/infomessage")
local InputContainer = require("ui/widget/container/inputcontainer")
local Notification = require("ui/widget/notification")
local TextWidget = require("ui/widget/textwidget")
local UIManager = require("ui/uimanager")
local WidgetContainer = require("ui/widget/container/widgetcontainer")
local lfs = require("libs/libkoreader-lfs")
local Screen = Device.screen

local DIR = "/mnt/us/dashboard"
-- Only a backstop: pull.sh ends by itself when the connection dies, and Wi-Fi can stall
-- for a minute after waking.
local PULL_TIMEOUT = 300
-- After waking, Wi-Fi needs 10 to 20 s to come back.
local WAKE_DELAY = 10
local WAKE_TRIES = 4
local BATTERY = "/sys/class/power_supply/bd71827_bat/"
-- If the picture is upside down on your stand, use DEVICE_ROTATED_CLOCKWISE.
local ROTATION = Screen.DEVICE_ROTATED_COUNTER_CLOCKWISE
local TABS = { "progress", "pnl", "crm" }

local function exists(path)
    return lfs.attributes(path, "mode") == "file"
end

-- What the dashboard did and when; if it ever freezes, the last line shows where.
local function note(event)
    local path = DIR .. "/events.log"
    if (lfs.attributes(path, "size") or 0) > 16384 then os.rename(path, DIR .. "/events.old.log") end
    local f = io.open(path, "a")
    if f then
        f:write(os.date("%Y-%m-%d %H:%M:%S "), event, "\n")
        f:close()
    end
end

local function readFile(name)
    local f = io.open(BATTERY .. name)
    if not f then return nil end
    local value = f:read("*l")
    f:close()
    return value
end

-- Only a hint to keep the battery between 30% and 80%; charging itself is never touched.
-- Read from the kernel files, not through powerd: on 9 Dec powerd was flooded with
-- charging-state queries all night while the dashboard was open.
local function batteryText()
    local level = tonumber(readFile("capacity"))
    if not level then return "" end
    local status = readFile("status")
    local plugged = status == "Charging" or status == "Full"
    if plugged and level >= 80 then return level .. "% Unplug" end
    if not plugged and level <= 30 then return level .. "% Plug in" end
    return level .. (plugged and "% Charging" or "% Battery")
end

local View = InputContainer:extend{ tab = 1, page = 1, covers_fullscreen = true }

function View:init()
    self.old_rotation = Screen:getRotationMode()
    -- The tilt sensor would rotate the file manager underneath.
    Device:toggleGSensor(false)
    Screen:setRotationMode(ROTATION)
    self.dimen = Geom:new{ x = 0, y = 0, w = Screen:getWidth(), h = Screen:getHeight() }
    self.ges_events = { Tap = { GestureRange:new{ ges = "tap", range = self.dimen } } }
    if Device:hasKeys() then
        self.key_events = { Close = { { Device.input.group.Back } } }
    end
    -- No keep-awake and no timer: the Kindle sleeps as usual and the picture stays on
    -- screen (KOReader's screensaver is set to "disable"). Refresh happens on open, on tap
    -- and once after waking.
    self.poll = function() self:checkPull() end
    self.wake_pull = function()
        self.wake_tries = self.wake_tries - 1
        self:pull(false)
    end
    self.wake_tries = 0
    -- KOReader's "Sleeping" box would cover the dashboard while the Kindle sleeps.
    self.old_sleep_message = G_reader_settings:isTrue("screensaver_show_message")
    G_reader_settings:makeFalse("screensaver_show_message")
    self.battery = batteryText()
    self:load()
    note("open")
    UIManager:nextTick(function() self:pull(false) end)
end

function View:file(page)
    return string.format("%s/img/%s-%d.png", DIR, TABS[self.tab], page)
end

function View:load()
    if self[1] then self[1]:free() end
    if not exists(self:file(self.page)) then self.page = 1 end
    if exists(self:file(self.page)) then
        self[1] = ImageWidget:new{
            file = self:file(self.page),
            file_do_cache = false,
            width = self.dimen.w,
            height = self.dimen.h,
        }
    else
        self[1] = TextWidget:new{
            text = "Loading the dashboard. Tap the top right corner to close.",
            face = Font:getFace("cfont", 22),
        }
    end
end

function View:paintTo(bb, x, y)
    bb:paintRect(x, y, self.dimen.w, self.dimen.h, Blitbuffer.COLOR_WHITE)
    self[1]:paintTo(bb, x, y)
    -- The free spot below "Updated" in the header, see dashboard/draw.mjs.
    local text = TextWidget:new{ text = self.battery, face = Font:getFace("cfont", 13), bold = true, max_width = 320 }
    local size = text:getSize()
    text:paintTo(bb, x + 1730 - math.floor(size.w / 2), y + 105 - math.floor(size.h / 2))
    text:free()
end

function View:onShow()
    UIManager:setDirty(self, "full")
    return true
end

function View:redraw()
    self.battery = batteryText()
    self:load()
    UIManager:setDirty(self, "full")
end

-- Zones match the header in dashboard/draw.mjs (2480 px wide, 150 px high, plus some slack).
function View:onTap(_, ges)
    local x = ges.pos.x * 2480 / self.dimen.w
    local y = ges.pos.y * 1860 / self.dimen.h
    if y > 190 then return true end
    if x >= 2190 then return self:onClose() end
    if x >= 1900 then
        self:pull(true)
    elseif x < 1560 then
        local tab = x < 560 and 1 or x < 1060 and 2 or 3
        -- Tapping the open tab shows its next page; load() wraps back to the first.
        self.page = tab == self.tab and self.page + 1 or 1
        self.tab = tab
        note("tab " .. TABS[tab] .. " " .. self.page)
        self:redraw()
    end
    return true
end

function View:pull(by_hand)
    if by_hand then
        self.by_hand = true
        UIManager:show(Notification:new{ text = "Refreshing…" })
    end
    UIManager:unschedule(self.wake_pull)
    if self.waited then return end -- one is already running
    self.waited = 0
    note("refresh start")
    os.remove(DIR .. "/status")
    os.execute("sh " .. DIR .. "/pull.sh >/dev/null 2>&1 </dev/null &")
    UIManager:scheduleIn(2, self.poll)
end

function View:checkPull()
    local f = io.open(DIR .. "/status")
    local status = f and f:read("*l")
    if f then f:close() end
    self.waited = self.waited + 2
    if not status and self.waited < PULL_TIMEOUT then
        UIManager:scheduleIn(2, self.poll)
        return
    end
    self.waited = nil
    note("refresh " .. (status or "timeout"))
    if status == "ok" then
        self:redraw()
    elseif self.by_hand then
        UIManager:show(InfoMessage:new{ text = "Refresh failed. Check Wi-Fi, or see " .. DIR .. "/log.txt", timeout = 5 })
    elseif status == "fail" and self.wake_tries > 0 then
        -- Not after a timeout: that download may still be running.
        UIManager:scheduleIn(WAKE_DELAY, self.wake_pull)
    end
    self.by_hand = nil
end

function View:onSuspend()
    note("sleep")
    UIManager:unschedule(self.wake_pull)
end

function View:onResume()
    note("wake")
    self.battery = batteryText()
    UIManager:setDirty(self, "full")
    self.wake_tries = WAKE_TRIES
    UIManager:scheduleIn(WAKE_DELAY, self.wake_pull)
end

function View:onClose()
    UIManager:close(self)
    return true
end

function View:onCloseWidget()
    UIManager:unschedule(self.poll)
    UIManager:unschedule(self.wake_pull)
    note("close")
    G_reader_settings:saveSetting("screensaver_show_message", self.old_sleep_message)
    if self[1] then self[1]:free() end
    Screen:setRotationMode(self.old_rotation)
    if G_reader_settings:nilOrFalse("input_ignore_gsensor") then
        Device:toggleGSensor(true)
    end
    UIManager:setDirty("all", "full")
end

local Dashboard = WidgetContainer:extend{ name = "dashboard", is_doc_only = false }

function Dashboard:init()
    self.ui.menu:registerToMainMenu(self)
    -- Left by the "Dashboard" library item.
    if os.remove(DIR .. "/autostart") then
        UIManager:scheduleIn(1, function() UIManager:show(View:new{}) end)
    end
end

function Dashboard:addToMainMenu(menu_items)
    menu_items.indie_dashboard = {
        text = "Indie Dashboard",
        sorting_hint = "tools",
        callback = function() UIManager:show(View:new{}) end,
    }
end

return Dashboard
