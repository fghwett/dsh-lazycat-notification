// Command lzc-notify is a small backend helper for deepseek-harness that
// sends system notifications to LazyCat clients through the official lzc-sdk
// Go SDK. It is intended to be called by the dsh-lazycat-notification plugin.
//
// Usage:
//
//	lzc-notify list-devices [--uid <uid>] [--online-only]
//	lzc-notify send --uid <uid> --title <title> --body <body>
//	    [--deeplink-url <url>] [--all-online | --device-id <id>,<id2>]
//
// Output is JSON on stdout, suitable for the Node plugin to parse.
package main

import (
	"context"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"net/url"
	"os"
	"strings"
	"time"

	gohelper "gitee.com/linakesi/lzc-sdk/lang/go"
	"gitee.com/linakesi/lzc-sdk/lang/go/common"
	"gitee.com/linakesi/lzc-sdk/lang/go/localdevice"
	"google.golang.org/grpc"
	"google.golang.org/grpc/metadata"
)

const requestTimeout = 20 * time.Second

type deviceResult struct {
	DeviceID string `json:"deviceId"`
	Name     string `json:"name"`
	Status   string `json:"status"` // sent | failed
	Error    string `json:"error,omitempty"`
}

type listDevicesResult struct {
	Devices []deviceInfo `json:"devices"`
}

type deviceInfo struct {
	DeviceID     string `json:"deviceId"`
	Name         string `json:"name"`
	Model        string `json:"model"`
	IsOnline     bool   `json:"isOnline"`
	DeviceAPIURL string `json:"deviceApiUrl,omitempty"`
}

type sendResult struct {
	OK      bool           `json:"ok"`
	Results []deviceResult `json:"results"`
}

func main() {
	if len(os.Args) < 2 {
		fail("usage: lzc-notify <list-devices|send> [options]")
	}

	switch os.Args[1] {
	case "list-devices":
		if err := runListDevices(os.Args[2:]); err != nil {
			fail("%v", err)
		}
	case "send":
		if err := runSend(os.Args[2:]); err != nil {
			fail("%v", err)
		}
	default:
		fail("unknown command %q", os.Args[1])
	}
}

func fail(format string, args ...any) {
	_ = json.NewEncoder(os.Stdout).Encode(map[string]any{
		"ok":    false,
		"error": fmt.Sprintf(format, args...),
	})
	os.Exit(1)
}

func uidFlag(fs *flag.FlagSet) string {
	uid := fs.String("uid", os.Getenv("LAZYCAT_UID"), "LazyCat user id (env LAZYCAT_UID)")
	if *uid == "" {
		fail("missing --uid (or set LAZYCAT_UID)")
	}
	return *uid
}

func runListDevices(args []string) error {
	fs := flag.NewFlagSet("list-devices", flag.ExitOnError)
	uid := fs.String("uid", os.Getenv("LAZYCAT_UID"), "LazyCat user id")
	onlineOnly := fs.Bool("online-only", false, "only list online devices")
	if err := fs.Parse(args); err != nil {
		return err
	}
	if *uid == "" {
		return errors.New("missing --uid (or set LAZYCAT_UID)")
	}

	ctx, cancel := context.WithTimeout(context.Background(), requestTimeout)
	defer cancel()

	gateway, err := gohelper.NewAPIGateway(ctx)
	if err != nil {
		return fmt.Errorf("create lzc api gateway: %w", err)
	}
	defer gateway.Close()

	reply, err := gateway.Devices.ListEndDevices(ctx, &common.ListEndDeviceRequest{Uid: *uid})
	if err != nil {
		return fmt.Errorf("list devices: %w", err)
	}

	devices := make([]deviceInfo, 0, len(reply.GetDevices()))
	for _, device := range reply.GetDevices() {
		if *onlineOnly && !device.GetIsOnline() {
			continue
		}
		devices = append(devices, deviceInfo{
			DeviceID:     device.GetUniqueDeivceId(),
			Name:         device.GetName(),
			Model:        device.GetModel(),
			IsOnline:     device.GetIsOnline(),
			DeviceAPIURL: device.GetDeviceApiUrl(),
		})
	}

	return json.NewEncoder(os.Stdout).Encode(listDevicesResult{Devices: devices})
}

func runSend(args []string) error {
	fs := flag.NewFlagSet("send", flag.ExitOnError)
	uid := fs.String("uid", os.Getenv("LAZYCAT_UID"), "LazyCat user id")
	title := fs.String("title", "", "notification title")
	body := fs.String("body", "", "notification body")
	deeplinkURL := fs.String("deeplink-url", "", "optional deeplink url")
	allOnline := fs.Bool("all-online", false, "send to all online devices")
	deviceIDs := fs.String("device-id", "", "comma-separated target device ids")
	if err := fs.Parse(args); err != nil {
		return err
	}
	if *uid == "" {
		return errors.New("missing --uid (or set LAZYCAT_UID)")
	}
	if strings.TrimSpace(*title) == "" {
		return errors.New("missing --title")
	}
	if strings.TrimSpace(*body) == "" {
		return errors.New("missing --body")
	}

	ctx, cancel := context.WithTimeout(context.Background(), requestTimeout)
	defer cancel()

	gateway, err := gohelper.NewAPIGateway(ctx)
	if err != nil {
		return fmt.Errorf("create lzc api gateway: %w", err)
	}
	defer gateway.Close()

	reply, err := gateway.Devices.ListEndDevices(ctx, &common.ListEndDeviceRequest{Uid: *uid})
	if err != nil {
		return fmt.Errorf("list devices: %w", err)
	}

	requested := map[string]bool{}
	for _, id := range strings.Split(*deviceIDs, ",") {
		if id = strings.TrimSpace(id); id != "" {
			requested[id] = true
		}
	}

	targets := make([]*common.EndDevice, 0)
	results := make([]deviceResult, 0)
	for _, device := range reply.GetDevices() {
		deviceID := device.GetUniqueDeivceId()
		if *allOnline && device.GetIsOnline() {
			targets = append(targets, device)
			continue
		}
		if requested[deviceID] {
			if !device.GetIsOnline() || strings.TrimSpace(device.GetDeviceApiUrl()) == "" {
				results = append(results, deviceResult{
					DeviceID: deviceID,
					Name:     device.GetName(),
					Status:   "failed",
					Error:    "device is offline or unavailable",
				})
				continue
			}
			targets = append(targets, device)
		}
	}

	if len(targets) == 0 && len(results) == 0 {
		return errors.New("no online or matched target devices")
	}

	for _, device := range targets {
		results = append(results, sendToDevice(ctx, device, *title, *body, *deeplinkURL))
	}

	ok := true
	for _, result := range results {
		if result.Status != "sent" {
			ok = false
			break
		}
	}

	return json.NewEncoder(os.Stdout).Encode(sendResult{OK: ok, Results: results})
}

func sendToDevice(ctx context.Context, device *common.EndDevice, title, body, deeplinkURL string) deviceResult {
	result := deviceResult{
		DeviceID: device.GetUniqueDeivceId(),
		Name:     device.GetName(),
	}

	parsedURL, err := url.Parse(device.GetDeviceApiUrl())
	if err != nil {
		result.Status = "failed"
		result.Error = fmt.Sprintf("parse device api url: %v", err)
		return result
	}
	if parsedURL.Host == "" {
		result.Status = "failed"
		result.Error = "device api url has no host"
		return result
	}

	cred, err := gohelper.BuildClientCredOption(gohelper.CAPath, gohelper.APPKeyPath, gohelper.APPCertPath)
	if err != nil {
		result.Status = "failed"
		result.Error = fmt.Sprintf("build device tls credentials: %v", err)
		return result
	}

	authConn, err := grpc.DialContext(ctx, parsedURL.Host, grpc.WithBlock(), cred)
	if err != nil {
		result.Status = "failed"
		result.Error = fmt.Sprintf("dial device api for auth: %v", err)
		return result
	}
	token, err := gohelper.RequestAuthToken(ctx, authConn)
	_ = authConn.Close()
	if err != nil {
		result.Status = "failed"
		result.Error = fmt.Sprintf("request device auth token: %v", err)
		return result
	}

	conn, err := grpc.DialContext(ctx, parsedURL.Host, grpc.WithBlock(), cred)
	if err != nil {
		result.Status = "failed"
		result.Error = fmt.Sprintf("dial device api: %v", err)
		return result
	}
	defer conn.Close()

	req := &localdevice.NotifyRequest{
		Title: title,
		Body:  body,
	}
	if deeplinkURL != "" {
		req.DeeplinkUrl = &deeplinkURL
	}

	ctx = metadata.AppendToOutgoingContext(ctx, "lzc_dapi_auth_token", token.Token)
	_, err = localdevice.NewNotificationServiceClient(conn).Notify(ctx, req)
	if err != nil {
		result.Status = "failed"
		result.Error = err.Error()
		return result
	}

	result.Status = "sent"
	return result
}
